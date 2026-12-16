/**
 * #1685: an Einladungslink and a Zugangsschlüssel end once the Administrator who created them is no longer an active
 * Administrator (deactivated, another role); those of another Administrator stay
 */

import { afterAll, describe, expect, it } from 'bun:test';
import { and, eq, gte, inArray } from 'drizzle-orm';
import { db } from '../db/connection';
import { accessKeys, auditLog, localAccounts, users } from '../db/schema';
import { keyOf } from '../services/access-key.service';
import { callApiAs, callPublic } from './helpers/auth';

const created: string[] = [];
const keyNames: string[] = [];
const address = (name: string) => {
	const email = `${name}-${crypto.randomUUID().slice(0, 8)}@example.com`;
	created.push(email);
	return email;
};

afterAll(async () => {
	await db.delete(accessKeys).where(inArray(accessKeys.name, keyNames));
	await db.delete(users).where(inArray(users.email, created));
	await db.delete(localAccounts).where(inArray(localAccounts.email, created));
});

const json = (body: object) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const administrator = async (name: string) => {
	const email = address(name);
	const [row] = await db.insert(users).values({ email, role: 'administrator' }).returning({ id: users.id });
	return { email, id: row.id };
};

/** The Einladungslink of a new Verwalter that `by` adds */
const invitationBy = async (by: string) => {
	const response = await callApiAs(by, '/api/v1/users', json({ email: address('eingeladen'), role: 'manager' }));
	return ((await response.json()) as { invitation: string }).invitation;
};

const keyBy = async (by: string) => {
	const name = `Schlüssel ${crypto.randomUUID().slice(0, 8)}`;
	keyNames.push(name);
	await callApiAs(by, '/api/v1/access-keys', json({ name }));
	return name;
};

const valid = async (invitation: string) => (await callPublic('GET', `/api/v1/invitations/${invitation}`)).status === 200;
const keyExists = async (name: string) => (await db.select().from(accessKeys).where(eq(accessKeys.name, name))).length === 1;

const change = (by: string, id: string, body: object) =>
	callApiAs(by, `/api/v1/users/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

describe('Einladungslinks und Zugangsschlüssel eines Administrators', () => {
	it.each([
		['deaktiviert', { active: false }],
		['zum Verwalter', { role: 'manager' }],
		['zum Betrachter', { role: 'viewer' }]
	])('enden, wenn er %s wird; die eines anderen Administrators gelten weiter', async (_, body) => {
		const leaving = await administrator('geht');
		const staying = await administrator('bleibt');
		const [hisLink, otherLink] = [await invitationBy(leaving.email), await invitationBy(staying.email)];
		const [hisKey, otherKey] = [await keyBy(leaving.email), await keyBy(staying.email)];

		expect((await change(staying.email, leaving.id, body)).status).toBe(200);

		expect(await valid(hisLink)).toBe(false);
		expect(await keyExists(hisKey)).toBe(false);
		expect(await valid(otherLink)).toBe(true);
		expect(await keyExists(otherKey)).toBe(true);
	});

	it('halten das Ende eines Schlüssels im Protokoll als Widerrufen fest, mit dem Administrator, der es auslöste', async () => {
		const leaving = await administrator('protokoll');
		const staying = await administrator('protokolliert');
		const name = await keyBy(leaving.email);
		const before = new Date(Date.now() - 1000);

		await change(staying.email, leaving.id, { active: false });

		const entries = await db
			.select({ details: auditLog.details, userEmail: auditLog.userEmail })
			.from(auditLog)
			.where(and(eq(auditLog.action, 'access_key_revoked'), gte(auditLog.occurredAt, before)));
		expect(entries).toContainEqual({ details: { name }, userEmail: staying.email });
	});

	it('enden nicht, wenn sich nur der Name der Rolle nicht ändert', async () => {
		const admin = await administrator('gleich');
		const other = await administrator('andere');
		const link = await invitationBy(admin.email);
		const key = await keyBy(admin.email);

		await change(other.email, admin.id, { role: 'administrator', active: true });

		expect(await valid(link)).toBe(true);
		expect(await keyExists(key)).toBe(true);
	});

	// fach review 1685 V-3: what was made before #1685 names no Administrator and ends as before
	it('ohne festgehaltenen Administrator gelten weiter', async () => {
		const leaving = await administrator('alt');
		const staying = await administrator('neu');
		const link = await invitationBy(leaving.email);
		const key = await keyBy(leaving.email);
		await db.update(users).set({ invitedBy: null }).where(eq(users.invitedBy, leaving.email));
		await db.update(accessKeys).set({ createdBy: null }).where(eq(accessKeys.name, key));

		await change(staying.email, leaving.id, { active: false });

		expect(await valid(link)).toBe(true);
		expect(await keyExists(key)).toBe(true);
	});

	// security review: a link or key made while its Administrator lost the role, after the ending had run
	it('gelten nicht, wenn ihr Administrator die Rolle verlor, während sie entstanden', async () => {
		const leaving = await administrator('mitten');
		const link = await invitationBy(leaving.email);
		const name = `Schlüssel ${crypto.randomUUID().slice(0, 8)}`;
		keyNames.push(name);
		const { key } = (await (await callApiAs(leaving.email, '/api/v1/access-keys', json({ name }))).json()) as { key: string };

		await db.update(users).set({ role: 'manager' }).where(eq(users.id, leaving.id)); // the change, without the ending

		expect(await valid(link)).toBe(false);
		expect(await keyOf(`Bearer ${key}`)).toBe('ACCESS_KEY_INVALID');
	});
});

// fach review 1685 R-2: the Administrator's address stays only as long as the link
describe('Der Administrator eines Einladungslinks', () => {
	it('wird mit dem benutzten Link gelöscht', async () => {
		const admin = await administrator('einlader');
		const invitation = await invitationBy(admin.email);
		const [invited] = await db.select({ email: users.email }).from(users).where(eq(users.invitedBy, admin.email));

		await callPublic('POST', `/api/v1/invitations/${invitation}`, { password: 'ein-langes-Passwort-1685' });

		const [row] = await db.select({ invitedBy: users.invitedBy }).from(users).where(eq(users.email, invited.email));
		expect(row.invitedBy).toBeNull();
	});
});
