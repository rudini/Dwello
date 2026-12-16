/**
 * #1527: users and their roles (Administrator, Verwalter) through the API, against the real database
 */

import { afterAll, afterEach, describe, expect, it } from 'bun:test';
import { and, eq, gte, inArray, ne } from 'drizzle-orm';
import { db } from '../db/connection';
import { auditLog, localAccounts, users } from '../db/schema';
import { setLocalAccount } from '../services/local-account.service';
import { leavesNoAdministrator } from '../services/user-change.service';
import pg from 'pg';
import { callApiAs, callPublic } from './helpers/auth';

const created: string[] = [];
const address = (name: string) => {
	const email = `${name}-${crypto.randomUUID().slice(0, 8)}@example.com`;
	created.push(email);
	return email;
};
const me = async (email: string) => (await callApiAs(email, '/api/v1/users/me')).json();

afterEach(() => {
	delete process.env.ALLOWED_EMAILS;
});
afterAll(async () => {
	await db.delete(users).where(inArray(users.email, created));
	await db.delete(localAccounts).where(inArray(localAccounts.email, created));
});

// security audit (decided 16.12.2026): an address with no row is refused until an Administrator adds it, so it never
// takes a role nobody gave it; only an installation without an active Administrator gets its first one this way
const refusedAsNotAdded = async (email: string) => {
	const response = await callApiAs(email, '/api/v1/users/me');
	expect(response.status).toBe(401);
	expect(((await response.json()) as { code: string }).code).toBe('USER_NOT_ADDED');
	expect(await db.select().from(users).where(eq(users.email, email))).toEqual([]);
};
const withoutActiveAdministrators = async (run: () => Promise<void>) => {
	const paused = await db.update(users).set({ active: false }).where(and(eq(users.role, 'administrator'), eq(users.active, true))).returning({ id: users.id });
	try {
		await run();
	} finally {
		if (paused.length) await db.update(users).set({ active: true }).where(inArray(users.id, paused.map(({ id }) => id)));
	}
};

describe('Rolle bei der ersten Anmeldung', () => {
	it('weist eine Adresse aus ALLOWED_EMAILS ab, die kein Administrator hinzugefügt hat', async () => {
		const email = address('liste');
		process.env.ALLOWED_EMAILS = `andere@example.com, ${email}`;
		await refusedAsNotAdded(email);
	});

	it('weist auch in der Entwicklung ohne ALLOWED_EMAILS eine Adresse ab, die kein Administrator hinzugefügt hat', async () => {
		await refusedAsNotAdded(address('entwicklung'));
	});

	it('macht die erste Adresse einer Installation ohne aktiven Administrator zum Administrator', async () => {
		const email = address('einrichtung');
		await withoutActiveAdministrators(async () => {
			expect(await me(email)).toEqual({ email, role: 'administrator' });
		});
	});

	// code review 1688-1 C-1, security review 1688-1: a first sign-in waits for one under way (the users' lock, as
	// user-change.service.ts), so of two at the same time only the first becomes Administrator
	it('macht eine erste Anmeldung nicht zum Administrator, während eine andere gerade Administrator wird', async () => {
		const [first, second] = [address('zuerst'), address('gleichzeitig')];
		await withoutActiveAdministrators(async () => {
			const other = new pg.Client({ connectionString: process.env.DATABASE_URL });
			await other.connect();
			try {
				await other.query('begin');
				await other.query(`select pg_advisory_xact_lock(hashtext('dwello.users'))`);
				await other.query(`insert into users (email, role) values ($1, 'administrator')`, [first]);
				const answer = callApiAs(second, '/api/v1/users/me');
				await Bun.sleep(200);
				await other.query('commit');
				expect((await answer).status).toBe(401);
			} finally {
				await other.end();
			}
		});
	});

	// code review 1527-1 C-2: ALLOWED_EMAILS limits only Google; a Konto mit Passwort is the operator's
	it('macht ein Konto mit Passwort ohne Zeile auch in der Demo zum Administrator', async () => {
		const email = address('konto');
		await setLocalAccount(email, 'ein-Passwort-1527');
		const [account] = await db.select({ id: localAccounts.id }).from(localAccounts).where(eq(localAccounts.email, email));
		process.env.ALLOWED_EMAILS = '*';
		const answer = await callApiAs(email, '/api/v1/users/me', {}, 'local', `local:${account.id}`);
		expect(await answer.json()).toEqual({ email, role: 'administrator' });
	});

	it('macht Besucher der öffentlichen Demo (ALLOWED_EMAILS=*) zu Verwaltern', async () => {
		const email = address('demo');
		process.env.ALLOWED_EMAILS = '*';
		expect(await me(email)).toEqual({ email, role: 'manager' });
	});
});

const withUser = async (name: string, role: 'administrator' | 'manager', active = true) => {
	const email = address(name);
	await db.insert(users).values({ email, role, active });
	return email;
};

describe('Zugang je Rolle und Zustand', () => {
	it('beendet die Sitzung eines deaktivierten Benutzers bei seiner nächsten Anfrage', async () => {
		const email = await withUser('deaktiviert', 'manager', false);
		const response = await callApiAs(email, '/api/v1/buildings');
		expect(response.status).toBe(401);
		expect(((await response.json()) as { code: string }).code).toBe('USER_DEACTIVATED');
	});

	it('verweigert einem Verwalter die Benutzer', async () => {
		const email = await withUser('manager', 'manager');
		const response = await callApiAs(email, '/api/v1/users');
		expect(response.status).toBe(403);
		expect(((await response.json()) as { code: string }).code).toBe('ADMINISTRATOR_ONLY');
	});

	it('lässt einen Verwalter mit den Daten arbeiten', async () => {
		const email = await withUser('arbeit', 'manager');
		expect((await callApiAs(email, '/api/v1/buildings')).status).toBe(200);
		expect((await callApiAs(email, '/api/v1/config')).status).toBe(200);
		expect((await callApiAs(email, '/api/v1/tenants')).status).toBe(200);
	});

	// #1527 (decided with the product owner's session): an AI program only reads data, with a Verwalter's rights
	it('gibt einem KI-Programm mit Zugangsschlüssel die Rechte eines Verwalters', async () => {
		// a session as accessKeyToken (middleware/auth.ts) signs it for the MCP tools
		const call = async (path: string) => (await callApiAs('ki-programm@dwello.invalid', path, {}, 'access-key', crypto.randomUUID())).status;
		expect(await call('/api/v1/buildings')).toBe(200);
		expect(await call('/api/v1/users')).toBe(403);
	});

	it('zeigt dem Administrator die Benutzer mit Rolle und Zustand', async () => {
		const admin = await withUser('admin', 'administrator');
		const inactive = await withUser('inaktiv', 'manager', false);
		const { data } = (await (await callApiAs(admin, '/api/v1/users')).json()) as { data: unknown[] };
		expect(data).toContainEqual(expect.objectContaining({ email: inactive, role: 'manager', active: false }));
		expect(data).toContainEqual(expect.objectContaining({ email: admin, role: 'administrator', active: true }));
	});
});

const send = async (as: string, method: string, path: string, body?: object | null) => {
	const response = await callApiAs(as, path, { method, body: body && JSON.stringify(body) });
	const text = await response.text();
	return { status: response.status, body: (text ? JSON.parse(text) : {}) as { code: string; id: string; invitation: string; data: { update_check: string } } };
};

describe('Benutzer verwalten', () => {
	it('fügt einen Verwalter hinzu und gibt seinen Einladungslink', async () => {
		const admin = await withUser('admin', 'administrator');
		const email = address('neu');
		const { status, body } = await send(admin, 'POST', '/api/v1/users', { email: email.toUpperCase(), role: 'manager' });
		expect(status).toBe(201);
		expect(body as object).toEqual({ id: expect.any(String), email, role: 'manager', active: true, invitation: expect.stringMatching(/^[\w-]{40,}$/) });
	});

	it('lehnt eine Adresse ab, die schon in der Liste steht', async () => {
		const admin = await withUser('admin', 'administrator');
		const { status, body } = await send(admin, 'POST', '/api/v1/users', { email: admin, role: 'manager' });
		expect(status).toBe(409);
		expect(body.code).toBe('USER_EXISTS');
	});

	it('lehnt eine Adresse ab, mit der sich niemand anmelden kann', async () => {
		const admin = await withUser('admin', 'administrator');
		const { status, body } = await send(admin, 'POST', '/api/v1/users', { email: 'keine-adresse', role: 'manager' });
		expect(status).toBe(400);
		expect(body.code).toBe('EMAIL_UNUSABLE');
	});

	it('ändert die Rolle und deaktiviert und aktiviert einen Benutzer', async () => {
		const admin = await withUser('admin', 'administrator');
		const email = await withUser('wechsel', 'manager');
		const [{ id }] = await db.select({ id: users.id }).from(users).where(inArray(users.email, [email]));
		expect((await send(admin, 'PATCH', `/api/v1/users/${id}`, { role: 'administrator' })).body).toMatchObject({ role: 'administrator', active: true });
		expect((await send(admin, 'PATCH', `/api/v1/users/${id}`, { active: false })).body).toMatchObject({ role: 'administrator', active: false });
		expect((await send(admin, 'PATCH', `/api/v1/users/${id}`, { active: true })).body).toMatchObject({ active: true });
	});

	// bun runs the test files one after the other: for this test, the other Administrators are deactivated
	it('verweigert dem letzten aktiven Administrator, die Rolle abzugeben oder sich zu deaktivieren', async () => {
		const admin = await withUser('letzter', 'administrator');
		const [{ id }] = await db.select({ id: users.id }).from(users).where(eq(users.email, admin));
		const others = await db
			.update(users)
			.set({ active: false })
			.where(and(eq(users.role, 'administrator'), eq(users.active, true), ne(users.id, id)))
			.returning({ id: users.id });
		try {
			for (const change of [{ role: 'manager' }, { role: 'viewer' }, { active: false }]) {
				const { status, body } = await send(admin, 'PATCH', `/api/v1/users/${id}`, change);
				expect(status).toBe(409);
				expect(body.code).toBe('LAST_ADMINISTRATOR');
			}
		} finally {
			if (others.length) await db.update(users).set({ active: true }).where(inArray(users.id, others.map((other) => other.id)));
		}
	});

	// found by the scenario «Benutzer wieder aktivieren»: a missing role must stay as it is
	it('ändert beim Deaktivieren und Aktivieren die Rolle nicht', async () => {
		const admin = await withUser('admin', 'administrator');
		const email = await withUser('ruhend', 'manager', false);
		const [{ id }] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
		expect((await send(admin, 'PATCH', `/api/v1/users/${id}`, { active: true })).body).toMatchObject({ role: 'manager', active: true });
		expect((await send(admin, 'PATCH', `/api/v1/users/${id}`, { active: false })).body).toMatchObject({ role: 'manager', active: false });
	});

	// #1533: a deactivated user can be removed, with his Konto mit Passwort; an active one is deactivated first
	it('entfernt einen deaktivierten Benutzer mit seinem Konto mit Passwort', async () => {
		const admin = await withUser('admin', 'administrator');
		const email = await withUser('weg', 'manager', false);
		await setLocalAccount(email, 'ein-Passwort-1533');
		const [{ id }] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
		expect((await send(admin, 'DELETE', `/api/v1/users/${id}`)).status).toBe(204);
		expect(await db.select().from(users).where(eq(users.email, email))).toEqual([]);
		expect(await db.select().from(localAccounts).where(eq(localAccounts.email, email))).toEqual([]);
	});

	// security review 1527: a listed address would come back as Administrator at its next sign-in (middleware/roles.ts)
	it('entfernt keinen Benutzer, dessen Adresse der Betreiber in ALLOWED_EMAILS nennt', async () => {
		const admin = await withUser('admin', 'administrator');
		const email = await withUser('gelistet', 'manager', false);
		process.env.ALLOWED_EMAILS = `andere@example.com, ${email.toUpperCase()}`;
		const [{ id }] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
		const { status, body } = await send(admin, 'DELETE', `/api/v1/users/${id}`);
		expect(status).toBe(409);
		expect(body.code).toBe('USER_LISTED');
		expect(await db.select().from(users).where(eq(users.email, email))).toHaveLength(1);
	});

	it('entfernt keinen aktiven Benutzer', async () => {
		const admin = await withUser('admin', 'administrator');
		const email = await withUser('aktiv', 'manager');
		const [{ id }] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
		const { status, body } = await send(admin, 'DELETE', `/api/v1/users/${id}`);
		expect(status).toBe(409);
		expect(body.code).toBe('USER_ACTIVE');
		expect(await db.select().from(users).where(eq(users.email, email))).toHaveLength(1);
	});

	it('kennt keinen Benutzer, den es nicht gibt', async () => {
		const admin = await withUser('admin', 'administrator');
		expect((await send(admin, 'PATCH', `/api/v1/users/${crypto.randomUUID()}`, { active: false })).status).toBe(404);
	});
});

const publicCall = async (method: string, path: string, body?: object) => {
	const response = await callPublic(method, path, body);
	return { status: response.status, body: await response.json() };
};

describe('Einladungslink', () => {
	const invited = async (role: 'administrator' | 'manager' = 'manager') => {
		const admin = await withUser('admin', 'administrator');
		const email = address('eingeladen');
		const { body } = await send(admin, 'POST', '/api/v1/users', { email, role });
		created.push(email);
		return { email, id: body.id as string, token: body.invitation as string };
	};
	afterAll(async () => {
		await db.delete(localAccounts).where(inArray(localAccounts.email, created));
	});

	it('nennt die Adresse, für die der Link ein Passwort festlegt', async () => {
		const { email, token } = await invited();
		expect(await publicCall('GET', `/api/v1/invitations/${token}`)).toEqual({ status: 200, body: { email } });
	});

	it('legt das Passwort fest, meldet an und gilt danach nicht mehr', async () => {
		const { email, token } = await invited();
		const { status, body } = await publicCall('POST', `/api/v1/invitations/${token}`, { password: 'neues-passwort-1' });
		expect(status).toBe(200);
		expect(body).toEqual({ sub: expect.stringMatching(/^local:/), email, name: email, passwordVersion: expect.any(Number) });
		expect((await publicCall('POST', '/api/v1/auth/password', { email, password: 'neues-passwort-1' })).status).toBe(200);
		const again = await publicCall('POST', `/api/v1/invitations/${token}`, { password: 'anderes-passwort-2' });
		expect(again).toMatchObject({ status: 404, body: { code: 'INVITATION_INVALID' } });
	});

	it('lehnt einen abgelaufenen Link ab', async () => {
		const { id, token } = await invited();
		await db.update(users).set({ invitationExpiresAt: new Date(Date.now() - 1000) }).where(eq(users.id, id));
		expect(await publicCall('GET', `/api/v1/invitations/${token}`)).toMatchObject({ status: 404, body: { code: 'INVITATION_INVALID' } });
	});

	// code review 1527-2 C-10: the privacy statement keeps the hash only while the link holds (#1533)
	it('vergisst einen abgelaufenen Link bei der nächsten Anfrage mit Sitzung', async () => {
		const { id } = await invited();
		await db.update(users).set({ invitationExpiresAt: new Date(Date.now() - 1000) }).where(eq(users.id, id));
		await callApiAs(await withUser('jemand', 'manager'), '/api/v1/users/me');
		expect(await db.select({ hash: users.invitationHash, until: users.invitationExpiresAt }).from(users).where(eq(users.id, id))).toEqual([
			{ hash: null, until: null }
		]);
	});

	it('lehnt den Link eines deaktivierten Benutzers ab', async () => {
		const { id, token } = await invited();
		await db.update(users).set({ active: false }).where(eq(users.id, id));
		expect(await publicCall('POST', `/api/v1/invitations/${token}`, { password: 'neues-passwort-1' })).toMatchObject({
			status: 404,
			body: { code: 'INVITATION_INVALID' }
		});
	});

	it('verlangt ein Passwort mit mindestens 8 Zeichen', async () => {
		const { token } = await invited();
		expect(await publicCall('POST', `/api/v1/invitations/${token}`, { password: 'kurz' })).toMatchObject({
			status: 400,
			body: { code: 'PASSWORD_TOO_SHORT' }
		});
	});

	it('verweigert einem deaktivierten Benutzer die Anmeldung mit Passwort', async () => {
		const { email, id, token } = await invited();
		await publicCall('POST', `/api/v1/invitations/${token}`, { password: 'neues-passwort-1' });
		await db.update(users).set({ active: false }).where(eq(users.id, id));
		expect(await publicCall('POST', '/api/v1/auth/password', { email, password: 'neues-passwort-1' })).toMatchObject({
			status: 403,
			body: { code: 'USER_DEACTIVATED' }
		});
	});
});

// #1527: the settings decided for the Administrator: Absender und Konto, KI, Zugangsschlüssel, Sicherung, Export aller
// Daten (and a tenant's export), Protokoll, users; the backend refuses them to a Verwalter, not only the pages
describe('Einstellungen des Administrators', () => {
	const ADMINISTRATOR_ONLY: [string, string, object?][] = [
		['GET', '/api/v1/access-keys'],
		['POST', '/api/v1/access-keys', { name: 'Schlüssel' }],
		['DELETE', `/api/v1/access-keys/${crypto.randomUUID()}`],
		['GET', '/api/v1/audit-log'],
		['POST', '/api/v1/audit-log/exports'],
		['DELETE', `/api/v1/audit-log/${crypto.randomUUID()}`],
		['GET', '/api/v1/export'],
		['GET', `/api/v1/tenants/${crypto.randomUUID()}/export`],
		['GET', `/api/v1/tenants/${crypto.randomUUID()}/export/files/document/${crypto.randomUUID()}`],
		['PUT', '/api/v1/local-accounts', { email: 'jemand@example.com', password: 'passwort-123' }],
		['DELETE', '/api/v1/local-accounts/jemand%40example.com'],
		['PUT', '/api/v1/ki-settings', { mode: 'none' }],
		['POST', '/api/v1/ki-settings/check', {}],
		['POST', '/api/v1/ki/model'],
		['GET', '/api/v1/backup'],
		['POST', '/api/v1/backup/new-code', {}],
		['POST', '/api/v1/backup/confirm', { code: 'x' }],
		['GET', '/api/v1/backup/emergency-sheet'],
		['PUT', '/api/v1/config', { company_name: 'Fremd AG' }],
		['PUT', '/api/v1/config/iban', { value: 'CH9300762011623852957' }],
		['DELETE', '/api/v1/config/iban'],
		['POST', `/api/v1/users/${crypto.randomUUID()}/invitation`],
		['PATCH', `/api/v1/users/${crypto.randomUUID()}`, { active: false }],
		['DELETE', `/api/v1/users/${crypto.randomUUID()}`],
		// #1533: updating Dwello and the search for new versions are the Administrators'
		['POST', '/api/v1/update'],
		['PUT', '/api/v1/config', { update_check: 'on' }],
		['PUT', '/api/v1/config/update_check', { value: 'on' }],
		// code review 1527-2 C-7: Elysia also takes a path with a slash at the end
		['PUT', '/api/v1/ki-settings/', { mode: 'none' }],
		['POST', '/api/v1/ki/model/'],
		['POST', '/api/v1/update/'],
		['GET', '/api/v1/access-keys/']
	];

	// every row with a body (null: none), or bun passes `done` as the third argument and waits for it
	it.each(ADMINISTRATOR_ONLY.map(([method, path, body]) => [method, path, body ?? null] as const))('verweigert einem Verwalter %s %s', async (method, path, body) => {
		const verwalter = await withUser('manager', 'manager');
		const { status, body: answer } = await send(verwalter, method, path, body);
		expect(status).toBe(403);
		expect(answer.code).toBe('ADMINISTRATOR_ONLY');
	});

	it('lässt einen Verwalter seine Anmeldung protokollieren', async () => {
		const verwalter = await withUser('manager', 'manager');
		const started = new Date();
		expect((await send(verwalter, 'POST', '/api/v1/audit-log/logins', { provider: 'local' })).status).toBe(201);
		await db.delete(auditLog).where(and(eq(auditLog.action, 'login'), gte(auditLog.occurredAt, started)));
	});
});

// #1527: Dwello always keeps one active Administrator (the rule alone, without the database)
describe('Letzter Administrator', () => {
	it('verweigert dem einzigen aktiven Administrator die Rolle Verwalter', () => {
		expect(leavesNoAdministrator(['a'], 'a', { role: 'manager' })).toBe(true);
	});

	// #1528, security review: a Betrachter is no Administrator either
	it('verweigert dem einzigen aktiven Administrator die Rolle Betrachter', () => {
		expect(leavesNoAdministrator(['a'], 'a', { role: 'viewer' })).toBe(true);
	});

	it('verweigert, den einzigen aktiven Administrator zu deaktivieren', () => {
		expect(leavesNoAdministrator(['a'], 'a', { active: false })).toBe(true);
	});

	it('lässt einen von zwei Administratoren die Rolle abgeben und deaktivieren', () => {
		expect(leavesNoAdministrator(['a', 'b'], 'a', { role: 'manager' })).toBe(false);
		expect(leavesNoAdministrator(['a', 'b'], 'a', { active: false })).toBe(false);
	});

	it('lässt den einzigen Administrator Administrator bleiben und einen Verwalter deaktivieren', () => {
		expect(leavesNoAdministrator(['a'], 'a', { role: 'administrator', active: true })).toBe(false);
		expect(leavesNoAdministrator(['a'], 'v', { active: false })).toBe(false);
	});
});
