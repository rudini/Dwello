/**
 * #1529: every Protokoll entry names the user who signed in or made the change; adding, changing, deactivating,
 * reactivating and removing a user are entries of their own (real PostgreSQL database)
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { auditLog, categories, localAccounts, users } from '../db/schema';
import { resetSetupAttempts } from '../services/setup.service';
import { callApiAs, callPublic } from './helpers/auth';

type Entry = { id: string; action: string; user: string | null; details: Record<string, unknown> };

const token = crypto.randomUUID().slice(0, 8);
// the signed-in Administrator has a row; an address without one is entered only in the demo, or as an installation's
// first Administrator (middleware/first-sign-in.ts)
const admin = `admin-${token}@example.com`;
const verwalter = `verwalter-${token}@example.com`;
const added = `neu-${token}@example.com`;

const send = (email: string, method: string, path: string, body?: object) =>
	callApiAs(email, path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
const entries = async (): Promise<Entry[]> => ((await (await send(admin, 'GET', '/api/v1/audit-log')).json()) as { data: Entry[] }).data;
const naming = async (text: string) => (await entries()).filter((entry) => JSON.stringify(entry.details).includes(text));

beforeAll(async () => {
	await db.insert(users).values({ email: admin, role: 'administrator' });
});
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

	// code review 1529-1 C-1: each request keeps its own user, also while another one waits (services/acting-user.ts)
	it('nennt bei gleichzeitigen Anfragen jeden Benutzer bei seinem eigenen Eintrag', async () => {
		const senders = Array.from({ length: 6 }, (_, n) => `gleichzeitig-${n}-${token}@example.com`);
		await Promise.all(senders.map((email) => send(admin, 'POST', '/api/v1/users', { email, role: 'manager' })));

		await Promise.all(senders.map((email) => send(email, 'POST', '/api/v1/audit-log/logins', { provider: 'local' })));

		const logins = (await entries()).filter((entry) => entry.action === 'login' && senders.includes(entry.user ?? ''));
		expect(logins.map((entry) => entry.user).sort()).toEqual([...senders].sort());
		await db.delete(users).where(inArray(users.email, senders));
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
			{ action: 'user_deactivated', user: admin, details: { email: added, role: 'viewer' } },
			{ action: 'user_reactivated', user: admin, details: { email: added, role: 'viewer' } },
			{ action: 'user_deactivated', user: admin, details: { email: added, role: 'viewer' } },
			{ action: 'user_removed', user: admin, details: { email: added, role: 'viewer' } }
		]);
	});

	it('hält nichts fest, wenn die Rolle gleich bleibt', async () => {
		const user = (await (await send(admin, 'POST', '/api/v1/users', { email: `gleich-${token}@example.com`, role: 'manager' })).json()) as { id: string };

		await send(admin, 'PATCH', `/api/v1/users/${user.id}`, { role: 'manager' });

		expect((await naming(`gleich-${token}`)).map((entry) => entry.action)).toEqual(['user_added']);
		await db.delete(users).where(eq(users.id, user.id));
	});
});

// Fachprüfung 1529-1 V-1 (product owner 2026-12-08): a user Dwello enters itself gets an entry naming that person
describe('Benutzer, die Dwello selbst einträgt', () => {
	it('hält die erste Anmeldung eines Besuchers der Demo fest, mit der Person als Benutzer', async () => {
		const first = `erste-${token}@example.com`;
		process.env.ALLOWED_EMAILS = '*';
		try {
			await send(first, 'GET', '/api/v1/users/me');
			await send(first, 'GET', '/api/v1/users/me');
		} finally {
			delete process.env.ALLOWED_EMAILS;
		}

		expect((await naming(first)).map(({ action, user, details }) => ({ action, user, details }))).toEqual([
			{ action: 'user_added_sign_in', user: first, details: { email: first, role: 'manager' } }
		]);
		await db.delete(users).where(eq(users.email, first));
	});

	it('hält den ersten Administrator der Einrichtung fest, mit ihm als Benutzer', async () => {
		const setup = `einrichtung-${token}@example.com`;
		process.env.SETUP_CODE = 'AUDI-T152';
		await db.delete(localAccounts);
		try {
			expect((await callPublic('POST', '/api/v1/setup', { code: 'AUDI-T152', email: setup, password: 'Einrichtungs-Passwort' })).status).toBe(201);

			expect((await naming(setup)).map(({ action, user, details }) => ({ action, user, details }))).toEqual([
				{ action: 'user_added_setup', user: setup, details: { email: setup, role: 'administrator' } }
			]);
		} finally {
			resetSetupAttempts();
			delete process.env.SETUP_CODE;
			await db.delete(localAccounts);
			await db.delete(users).where(eq(users.email, setup));
		}
	});
});
