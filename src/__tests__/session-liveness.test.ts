import { describe, expect, it, vi } from 'vitest';
import { generateJwt } from '$lib/server/auth';
import { POST as refresh } from '../routes/auth/refresh/+server';
import { GET as me } from '../routes/auth/me/+server';
import ended from '../../tests/contracts/user-deactivated.json';
import role from '../../tests/contracts/users-me.json';

// #1505: the BFF checks the signature only; a session the backend ended (new password, deleted account) must not live on
const account = {
	sub: 'local:1',
	email: 'verwalter@example.com',
	name: 'Vera',
	provider: 'local' as const
};

async function session(provider: 'local' | 'google', backend: Response) {
	const jwt = await generateJwt({ ...account, provider });
	const jar = new Map<string, string>([
		['dwello_session', jwt],
		['dwello_xsrf', 'xsrf']
	]);
	const deleted: string[] = [];
	const cookies = {
		get: (name: string) => jar.get(name),
		set: (name: string, value: string) => jar.set(name, value),
		delete: (name: string) => void deleted.push(name)
	};
	const fetch = vi.fn(async () => backend);
	const request = new Request('http://localhost/auth/refresh', {
		method: 'POST',
		headers: { 'X-XSRF-TOKEN': 'xsrf' }
	});
	return { jwt, jar, deleted, cookies, fetch, request };
}

describe('Sitzung, die das Backend beendet hat', () => {
	it('wird nicht verlängert und ihre Cookies werden gelöscht', async () => {
		const { jwt, jar, deleted, cookies, fetch, request } = await session(
			'local',
			Response.json(ended, { status: 401 })
		);

		const response = await refresh({ request, cookies, fetch } as never);

		expect(response.status).toBe(401);
		expect(jar.get('dwello_session')).toBe(jwt);
		expect(deleted).toContain('dwello_session');
	});

	it('bleibt für /auth/me eines Kontos mit Passwort nicht angemeldet', async () => {
		const { cookies, fetch, deleted } = await session(
			'local',
			Response.json(ended, { status: 401 })
		);

		const response = await me({ cookies, fetch } as never);

		expect(response.status).toBe(401);
		expect(deleted).toContain('dwello_session');
	});

	it('wird bei einer lebenden Sitzung verlängert', async () => {
		const { deleted, cookies, fetch, request } = await session('local', Response.json(role));

		expect((await refresh({ request, cookies, fetch } as never)).status).toBe(200);
		expect(fetch).toHaveBeenCalled();
		expect(deleted).toEqual([]);
	});
});
