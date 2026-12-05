import { describe, expect, it } from 'vitest';
import { actions, load } from '../routes/invite/+page.server';
import { verifyJwt } from '$lib/server/auth';
import invitation from '../../tests/contracts/invitation.json';
import invalid from '../../tests/contracts/invitation-invalid.json';
import account from '../../tests/contracts/auth-password.json';

// #1527: the page of an Einladungslink names the address, sets the password and signs the person in
const TOKEN = 'Zx9yQ1w2E3r4T5z6U7i8O9p0A1s2D3f4G5h6J7k8L9m';
const backend = (status: number, body: object) => {
	const calls: { url: string; init?: RequestInit }[] = [];
	const fetch = async (url: string, init?: RequestInit) => {
		calls.push({ url, init });
		return url.endsWith('/audit-log/logins')
			? new Response(null, { status: 201 })
			: Response.json(body, { status });
	};
	return { fetch, calls };
};
const url = new URL(`http://localhost/invite?token=${TOKEN}`);

async function submit(
	status: number,
	body: object,
	password = 'ein-langes-Passwort',
	repeat = password
) {
	const jar = new Map<string, string>();
	const form = new FormData();
	form.set('password', password);
	form.set('repeat', repeat);
	const { fetch, calls } = backend(status, body);
	try {
		return {
			result: await actions.default({
				url,
				request: new Request(url, { method: 'POST', body: form }),
				cookies: {
					set: (name: string, value: string) => jar.set(name, value),
					get: (name: string) => jar.get(name)
				},
				fetch
			} as never),
			jar,
			calls
		};
	} catch (thrown) {
		return { result: thrown, jar, calls };
	}
}

describe('Einladungslink (#1527)', () => {
	it('nennt die Adresse, für die das Passwort gilt', async () => {
		const { fetch, calls } = backend(200, invitation);
		expect(await load({ url, fetch } as never)).toEqual({ email: 'neu@example.ch', invalid: null });
		expect(calls[0].url).toMatch(new RegExp(`/api/v1/invitations/${TOKEN}$`));
	});

	it('sagt bei einem Link, der nicht mehr gilt, was zu tun ist', async () => {
		expect(await load({ url, fetch: backend(404, invalid).fetch } as never)).toEqual({
			email: null,
			invalid:
				'Dieser Link gilt nicht mehr: Er ist abgelaufen oder wurde bereits benutzt. Bitten Sie die Person, die Ihnen den Link gegeben hat, um einen neuen.'
		});
	});

	it('legt das Passwort fest, meldet die Person an und führt zur Übersicht', async () => {
		const { result, jar, calls } = await submit(200, account);
		expect(JSON.parse(String(calls[0].init?.body))).toEqual({ password: 'ein-langes-Passwort' });
		expect(result).toMatchObject({ status: 303, location: '/dashboard' });
		expect(await verifyJwt(jar.get('dwello_session')!)).toMatchObject({
			sub: account.sub,
			provider: 'local'
		});
	});

	it('verlangt das Passwort zweimal gleich und fragt das Backend sonst nicht', async () => {
		const { result, calls } = await submit(200, account, 'ein-langes-Passwort', 'ein-anderes');
		expect(result).toMatchObject({
			status: 400,
			data: {
				error:
					'Die beiden Passwörter stimmen nicht überein. Geben Sie das Passwort zweimal gleich ein.'
			}
		});
		expect(calls).toEqual([]);
	});

	it('nennt den Grund, wenn das Backend das Passwort ablehnt', async () => {
		const { result, jar } = await submit(404, invalid);
		expect(result).toMatchObject({
			status: 404,
			data: { error: expect.stringContaining('Dieser Link gilt nicht mehr') }
		});
		expect(jar.has('dwello_session')).toBe(false);
	});
});
