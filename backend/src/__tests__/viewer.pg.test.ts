/**
 * #1528: the Betrachter reads everything and changes nothing; the backend refuses each change itself
 */

import { afterAll, describe, expect, it } from 'bun:test';
import { and, eq, gte, inArray } from 'drizzle-orm';
import { app } from '../app';
import { db } from '../db/connection';
import { auditLog, users } from '../db/schema';
import { callApiAs } from './helpers/auth';

const created: string[] = [];
const withUser = async (role: 'administrator' | 'manager' | 'viewer') => {
	const email = `${role}-${crypto.randomUUID().slice(0, 8)}@example.com`;
	created.push(email);
	await db.insert(users).values({ email, role });
	return email;
};
afterAll(async () => {
	await db.delete(users).where(inArray(users.email, created));
});

const send = async (as: string, method: string, path: string, body: object | null = {}) => {
	const response = await callApiAs(as, path, { method, body: body && JSON.stringify(body) });
	const text = await response.text();
	return { status: response.status, code: (text.startsWith('{') ? JSON.parse(text).code : undefined) as string | undefined };
};

// The changes without a session (sign-in, Einrichtung, Einladungslink, AI programs with their own key: app.ts), and
// the requests that only read although they are no GET. Every other route that is no GET refuses a Betrachter
const WITHOUT_SESSION = ['POST /api/v1/auth/password/', 'POST /api/v1/setup/', 'POST /api/v1/invitations/:token/', 'POST /mcp'];
const READS = [
	'POST /api/v1/audit-log/logins', // every sign-in is recorded
	'POST /api/v1/reports/pdf', // the Jahresbericht as PDF, made from what the page shows
	'POST /api/v1/auth/logout/' // #1701: «Abmelden» ends the session on the server for every role
];
const READ = ['GET', 'HEAD', 'OPTIONS'];
const changes = app.routes
	.map(({ method, path }) => `${method} ${path}`)
	.filter((route) => !READ.includes(route.split(' ')[0]) && ![...WITHOUT_SESSION, ...READS].includes(route));
const PARAMS: Record<string, string> = { email: 'jemand%40example.com', validFrom: '2026-01-01', key: 'company_name' };
const address = (path: string) => path.replace(/:(\w+)/g, (_, name: string) => PARAMS[name] ?? crypto.randomUUID());

describe('Betrachter', () => {
	it('lässt sich als Rolle eines Benutzers hinzufügen', async () => {
		const admin = await withUser('administrator');
		const email = `neu-${crypto.randomUUID().slice(0, 8)}@example.com`;
		created.push(email);
		const { status } = await send(admin, 'POST', '/api/v1/users', { email, role: 'viewer' });
		expect(status).toBe(201);
		expect((await send(email, 'GET', '/api/v1/users/me', null)).status).toBe(200);
	});

	it('liest die Daten', async () => {
		const viewer = await withUser('viewer');
		expect((await send(viewer, 'GET', '/api/v1/buildings', null)).status).toBe(200);
		expect((await send(viewer, 'GET', '/api/v1/statements', null)).status).toBe(200);
	});

	it('kennt jede Route ohne Sitzung und jede lesende, die es hier ausnimmt', () => {
		const routes = app.routes.map(({ method, path }) => `${method} ${path}`);
		for (const route of [...WITHOUT_SESSION, ...READS]) expect(routes).toContain(route);
		expect(changes.length).toBeGreaterThan(80);
	});

	// a new route is in the list by itself: what it changes, a Betrachter may not
	it.each(changes)('verweigert einem Betrachter %s', async (route) => {
		const viewer = await withUser('viewer');
		const [method, path] = route.split(' ');
		const { status, code } = await send(viewer, method, address(path));
		expect(status).toBe(403);
		expect(['VIEWER_READ_ONLY', 'ADMINISTRATOR_ONLY']).toContain(code!);
	});

	it('verweigert einem Betrachter eine Änderung mit dem Code VIEWER_READ_ONLY', async () => {
		const viewer = await withUser('viewer');
		expect(await send(viewer, 'POST', '/api/v1/buildings', { name: 'Fremd' })).toEqual({ status: 403, code: 'VIEWER_READ_ONLY' });
	});

	it('verweigert einem Betrachter die Exporte (nur Administrator)', async () => {
		const viewer = await withUser('viewer');
		expect(await send(viewer, 'GET', '/api/v1/export', null)).toEqual({ status: 403, code: 'ADMINISTRATOR_ONLY' });
		expect(await send(viewer, 'GET', `/api/v1/tenants/${crypto.randomUUID()}/export`, null)).toEqual({ status: 403, code: 'ADMINISTRATOR_ONLY' });
	});

	it('protokolliert die Anmeldung eines Betrachters', async () => {
		const viewer = await withUser('viewer');
		const started = new Date();
		expect((await send(viewer, 'POST', '/api/v1/audit-log/logins', { provider: 'local' })).status).toBe(201);
		await db.delete(auditLog).where(and(eq(auditLog.action, 'login'), gte(auditLog.occurredAt, started)));
	});

	it('lässt einen Verwalter weiter ändern', async () => {
		const manager = await withUser('manager');
		const { code } = await send(manager, 'PUT', `/api/v1/buildings/${crypto.randomUUID()}`, { name: 'x' });
		expect(code).not.toBe('VIEWER_READ_ONLY');
	});
});
