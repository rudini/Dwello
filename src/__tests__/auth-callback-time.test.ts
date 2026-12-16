import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeJwt } from 'jose';

// #1500: what the callback stamps as the sign-in time of the session
let authTime: number | undefined;
let email = 'verwalter@example.com';
vi.mock('$lib/server/oauth', async (original) => ({
	...(await original<typeof import('$lib/server/oauth')>()),
	exchangeCodeForToken: async () => ({
		access_token: 'a',
		token_type: 'Bearer',
		expires_in: 1,
		id_token: 'signed'
	}),
	fetchUserProfile: async () => ({
		sub: 'g-1',
		email,
		name: 'Vera',
		provider: 'google',
		emailVerified: true
	}),
	verifiedAuthTime: async () => authTime
}));
vi.mock('$lib/server/login-flow', async (original) => ({
	...(await original<typeof import('$lib/server/login-flow')>()),
	recordLogin: async () => {}
}));

import { GET } from '../routes/auth/callback/+server';

const NOW = Date.parse('2026-12-11T12:00:00Z') / 1000;
beforeEach(() => vi.useFakeTimers({ now: NOW * 1000, toFake: ['Date'] }));

async function callback(flow: object, running: [string, string][] = []) {
	const jar = new Map<string, string>([
		...running,
		['dwello_oauth_state', 's'],
		['dwello_login', JSON.stringify(flow)]
	]);
	const cookies = {
		get: (n: string) => jar.get(n),
		set: (n: string, v: string) => void jar.set(n, v),
		delete: (n: string) => void jar.delete(n)
	};
	const url = new URL('http://localhost:3000/auth/callback?code=c&state=s');
	const redirected = await Promise.resolve(GET({ url, cookies } as never)).then(
		() => null,
		(r: { location: string }) => r
	);
	return { jar, redirected };
}
const signedInAt = (jar: Map<string, string>) => decodeJwt(jar.get('dwello_session')!).auth_time;

describe('Zeit der Anmeldung in der Sitzung', () => {
	it('übernimmt die auth_time, die der Anbieter bestätigt hat', async () => {
		authTime = NOW - 60;
		const { jar } = await callback({ provider: 'google', redirectTo: '/dashboard' });
		expect(signedInAt(jar)).toBe(NOW - 60);
	});

	it('setzt bei einer stillen Anmeldung ohne auth_time nicht «jetzt» ein', async () => {
		authTime = undefined;
		const { jar } = await callback({ provider: 'google', redirectTo: '/dashboard' });
		expect(signedInAt(jar)).toBeLessThan(NOW - 24 * 3600);
	});

	it('verlangt bei einer erneuten Anmeldung eine frische auth_time', async () => {
		authTime = NOW - 3600; // the provider signed the browser in again without asking for the password
		const { jar, redirected } = await callback({
			provider: 'google',
			redirectTo: '/backup',
			reauth: true
		});
		expect(redirected?.location).toBe('/login?error=failed');
		expect(jar.has('dwello_session')).toBe(false);
	});

	// the provider names no auth_time (e.g. it ignores max_age): no proof of a new sign-in, none is made up
	it('verlangt bei einer erneuten Anmeldung ohne auth_time eine neue Anmeldung statt «jetzt» einzusetzen', async () => {
		authTime = undefined;
		const { jar, redirected } = await callback({
			provider: 'google',
			redirectTo: '/backup',
			reauth: true
		});
		expect(redirected?.location).toBe('/login?error=failed');
		expect(jar.has('dwello_session')).toBe(false);
	});

	it('nimmt bei einer erneuten Anmeldung eine frische auth_time an', async () => {
		authTime = NOW - 20;
		const { jar, redirected } = await callback({
			provider: 'google',
			redirectTo: '/backup',
			reauth: true
		});
		expect(redirected?.location).toBe('/backup');
		expect(signedInAt(jar)).toBe(NOW - 20);
	});
});

// Any page can start a login flow through /auth/login: a sign-in that fails or is refused never ends a running session
describe('Laufende Sitzung bei einer gescheiterten Anmeldung', () => {
	const running: [string, string][] = [
		['dwello_session', 'running-jwt'],
		['dwello_xsrf', 'running-xsrf']
	];

	it('bleibt bestehen, wenn die erneute Anmeldung nicht frisch ist', async () => {
		authTime = NOW - 3600;
		const { jar, redirected } = await callback(
			{ provider: 'google', redirectTo: '/backup', reauth: true },
			running
		);
		expect(redirected?.location).toBe('/login?error=failed');
		expect([jar.get('dwello_session'), jar.get('dwello_xsrf')]).toEqual([
			'running-jwt',
			'running-xsrf'
		]);
	});

	it('bleibt bestehen, wenn die Adresse nicht zugelassen ist', async () => {
		vi.stubEnv('ALLOWED_EMAILS', 'verwalter@example.com');
		email = 'fremd@example.com';
		try {
			const { jar, redirected } = await callback(
				{ provider: 'google', redirectTo: '/dashboard' },
				running
			);
			expect(redirected?.location).toBe('/login?error=not_allowed');
			expect([jar.get('dwello_session'), jar.get('dwello_xsrf')]).toEqual([
				'running-jwt',
				'running-xsrf'
			]);
		} finally {
			email = 'verwalter@example.com';
			vi.unstubAllEnvs();
		}
	});
});
