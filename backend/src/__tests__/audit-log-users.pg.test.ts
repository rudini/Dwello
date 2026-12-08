/**
 * #1529: every Protokoll entry names the user who signed in or made the change; adding, changing, deactivating,
 * reactivating and removing a user are entries of their own (real PostgreSQL database)
 */

import { afterAll, describe, expect, it } from 'bun:test';
import { eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { auditLog, categories, users } from '../db/schema';
import { callApiAs } from './helpers/auth';

type Entry = { id: string; action: string; user: string | null; details: Record<string, unknown> };

const token = crypto.randomUUID().slice(0, 8);
// no ALLOWED_EMAILS in the tests: an address signing in for the first time is an Administrator (middleware/roles.ts)
const admin = `admin-${token}@example.com`;
const verwalter = `verwalter-${token}@example.com`;
const added = `neu-${token}@example.com`;

const send = (email: string, method: string, path: string, body?: object) =>
	callApiAs(email, path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
const entries = async (): Promise<Entry[]> => ((await (await send(admin, 'GET', '/api/v1/audit-log')).json()) as { data: Entry[] }).data;
const naming = async (text: string) => (await entries()).filter((entry) => JSON.stringify(entry.details).includes(text));

afterAll(async () => {
	await db.delete(auditLog).where(sql`${auditLog.details}::text like ${`%${token}%`} or ${auditLog.userEmail}::text like ${`%${token}%`}`);
	await db.delete(categories).where(eq(categories.name, `Gartenpflege ${token}`));
	await db.delete(users).where(inArray(users.email, [admin, verwalter, added]));
});

describe('Benutzer eines Eintrags', () => {
	it('nennt bei einer Änderung den Benutzer, der sie gemacht hat', async () => {
		await send(admin, 'POST', '/api/v1/users', { email: verwalter, role: 'manager' });
		const category = (await (await send(admin, 'POST', '/api/v1/categories', { name: `Gartenpflege ${token}`, isAllowedUtilityCost: true })).json()) as { id: string };

		expect((await send(verwalter, 'PUT', `/api/v1/categories/${category.id}`, { isAllowedUtilityCost: false })).status).toBe(200);

		const [entry] = (await naming(`Gartenpflege ${token}`)).filter((one) => one.action === 'category_allocability_changed');
		expect(entry.user).toBe(verwalter);
	});

	it('nennt bei einer Anmeldung den Benutzer, der sich angemeldet hat', async () => {
		await send(verwalter, 'POST', '/api/v1/audit-log/logins', { provider: 'google' });

		const [login] = (await entries()).filter((entry) => entry.action === 'login' && entry.user === verwalter);
		expect(login.details).toEqual({ provider: 'google' });
	});

	it('nennt bei einem Eintrag von vor der Benutzerverwaltung keinen Benutzer', async () => {
		const [old] = await db.insert(auditLog).values({ action: 'statement_corrected', details: { number: `NK-${token}` } }).returning();

		expect((await entries()).find((entry) => entry.id === old.id)?.user).toBeNull();
	});
});

describe('Einträge der Benutzerverwaltung', () => {
	it('hält Hinzufügen, Rolle ändern, Deaktivieren, wieder Aktivieren und Entfernen fest, mit dem Administrator', async () => {
		const user = (await (await send(admin, 'POST', '/api/v1/users', { email: added, role: 'manager' })).json()) as { id: string };
		await send(admin, 'PATCH', `/api/v1/users/${user.id}`, { role: 'viewer' });
		await send(admin, 'PATCH', `/api/v1/users/${user.id}`, { active: false });
		await send(admin, 'PATCH', `/api/v1/users/${user.id}`, { active: true });
		await send(admin, 'PATCH', `/api/v1/users/${user.id}`, { active: false });
		await send(admin, 'DELETE', `/api/v1/users/${user.id}`);

		const recorded = (await naming(added)).reverse().map(({ action, user, details }) => ({ action, user, details }));
		expect(recorded).toEqual([
			{ action: 'user_added', user: admin, details: { email: added, role: 'manager' } },
			{ action: 'user_role_changed', user: admin, details: { email: added, from: 'manager', to: 'viewer' } },
			{ action: 'user_deactivated', user: admin, details: { email: added } },
			{ action: 'user_reactivated', user: admin, details: { email: added } },
			{ action: 'user_deactivated', user: admin, details: { email: added } },
			{ action: 'user_removed', user: admin, details: { email: added } }
		]);
	});

	it('hält nichts fest, wenn die Rolle gleich bleibt', async () => {
		const user = (await (await send(admin, 'POST', '/api/v1/users', { email: `gleich-${token}@example.com`, role: 'manager' })).json()) as { id: string };

		await send(admin, 'PATCH', `/api/v1/users/${user.id}`, { role: 'manager' });

		expect((await naming(`gleich-${token}`)).map((entry) => entry.action)).toEqual(['user_added']);
		await db.delete(users).where(eq(users.id, user.id));
	});
});
