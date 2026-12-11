import { describe, it, expect, vi } from 'vitest';
import { SignJWT } from 'jose';
import { env } from '../../tests/mocks/env'; // what vitest provides as $env/dynamic/private
import { generateJwt } from '$lib/server/auth';
import { handle } from '../hooks.server';
import setupHealth from '../../tests/contracts/health-backup-setup.json';
import staleHealth from '../../tests/contracts/health-backup-stale.json';
import me from '../../tests/contracts/users-me.json';

const user = {
	sub: 'user-1',
	email: 'verwalter@example.com',
	name: 'Vera Verwalter',
	provider: 'google' as const
};
const token = () => generateJwt(user);
// Signed like a session, but expired a minute ago
const expiredToken = () =>
	new SignJWT({ ...user })
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuer('dwello')
		.setAudience('dwello-app')
		.setExpirationTime(Math.floor(Date.now() / 1000) - 60)
		.sign(new TextEncoder().encode(env.JWT_SECRET));

// Runs the server hook for a request; `resolve` stands for rendering the page
async function request(path: string, session?: string) {
	const url = new URL(`http://localhost:3000${path}`);
	const event = {
		url,
		params: {},
		request: new Request(url),
		cookies: {
			get: (name: string) => (name === 'dwello_session' ? session : undefined),
			set: () => {}
		},
		locals: {} as App.Locals
	};
	const resolve = vi.fn(async () => new Response('Seite'));
	const response = await handle({ event, resolve } as never);
	return { response, resolve, locals: event.locals };
}

describe('Zugang nur mit Anmeldung', () => {
	it('öffnet geschützte Seiten mit gültiger Sitzung und kennt den Benutzer', async () => {
		const { response, locals } = await request('/buildings', await token());

		expect(await response.text()).toBe('Seite');
		expect(locals.user).toMatchObject({
			sub: 'user-1',
			name: 'Vera Verwalter',
			email: 'verwalter@example.com'
		});
	});

	it('schickt ohne Anmeldung zur Anmeldeseite und merkt sich die verlangte Seite', async () => {
		const { response, resolve } = await request('/statements?status=overdue');

		expect(response.status).toBe(303);
		expect(response.headers.get('location')).toBe(
			'/login?redirectTo=%2Fstatements%3Fstatus%3Doverdue'
		);
		expect(resolve).not.toHaveBeenCalled();
	});

	it('behandelt eine abgelaufene Sitzung wie keine Anmeldung', async () => {
		const expired = await expiredToken();

		const { response } = await request('/dashboard', expired);

		expect(response.status).toBe(303);
		expect(response.headers.get('location')).toBe('/login?redirectTo=%2Fdashboard');
	});

	// #1509: only HS256 counts, whatever the header of the token says
	it('behandelt eine mit HS384 signierte Sitzung wie keine Anmeldung', async () => {
		const forged = await new SignJWT({ ...user })
			.setProtectedHeader({ alg: 'HS384' })
			.setIssuer('dwello')
			.setAudience('dwello-app')
			.setExpirationTime('1h')
			.sign(new TextEncoder().encode(env.JWT_SECRET));

		const { response } = await request('/dashboard', forged);

		expect(response.status).toBe(303);
	});

	it('beantwortet API-Aufrufe ohne Anmeldung mit 401', async () => {
		const { response } = await request('/api/buildings');

		expect(response.status).toBe(401);
	});

	// /mcp: the backend checks the Zugangsschlüssel (#817)
	it.each(['/login', '/auth/login?provider=google', '/auth/callback?code=x', '/health', '/mcp'])(
		'lässt %s ohne Anmeldung zu',
		async (path) => {
			const { response } = await request(path);

			expect(await response.text()).toBe('Seite');
		}
	);

	it('führt Angemeldete von der Anmeldeseite zum Dashboard', async () => {
		const { response } = await request('/login', await token());

		expect(response.status).toBe(303);
		expect(response.headers.get('location')).toBe('/dashboard');
	});
});

// #718 (A8): until the Wiederherstellungscode is confirmed, every page leads to «Sicherung einrichten»
describe('Sicherung noch nicht eingerichtet', () => {
	// #1527: the role of the session, as the backend gives it (tests/contracts/users-me.json: an Administrator)
	async function withBackup(path: string, health: object, role = me.role) {
		const url = new URL(`http://localhost:3000${path}`);
		const event = {
			url,
			params: {},
			request: new Request(url),
			cookies: {
				get: (name: string) => (name === 'dwello_session' ? session : undefined),
				set: () => {}
			},
			locals: {} as App.Locals,
			fetch: vi.fn(async (address: string) => Response.json(address.endsWith('/api/v1/users/me') ? { ...me, role } : health))
		};
		const session = await token();
		const resolve = vi.fn(async () => new Response('Seite'));
		return { response: await handle({ event, resolve } as never), resolve };
	}

	it('führt jede Seite zur Sicherung', async () => {
		const { response, resolve } = await withBackup('/dashboard', setupHealth);
		expect(response.status).toBe(303);
		expect(response.headers.get('location')).toBe('/backup');
		expect(resolve).not.toHaveBeenCalled();
	});

	// #1527 (fach review 1527-1 V-1): the code belongs to an Administrator; a Verwalter keeps working
	it('führt einen Verwalter nicht zur Sicherung', async () => {
		expect(await (await withBackup('/dashboard', setupHealth, 'manager')).response.text()).toBe('Seite');
	});

	it('öffnet die Sicherung, ihr Notfallblatt, die Datenschutzerklärung und die API', async () => {
		for (const path of ['/backup', '/backup/sheet', '/privacy', '/api/v1/buildings'])
			expect(await (await withBackup(path, setupHealth)).response.text()).toBe('Seite');
	});

	it('öffnet jede Seite, sobald der Code bestätigt ist', async () => {
		expect(await (await withBackup('/dashboard', staleHealth)).response.text()).toBe('Seite');
	});
});
