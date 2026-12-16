import { describe, expect, it } from 'vitest';
import { env } from '../../tests/mocks/env'; // what vitest provides as $env/dynamic/private
import { addUser, changeUser, loadUsers, newInvitation, removeUser } from '$lib/server/users';
import users from '../../tests/contracts/users.json';
import added from '../../tests/contracts/user-added.json';
import changed from '../../tests/contracts/user.json';
import lastAdministrator from '../../tests/contracts/user-last-administrator.json';
import { load } from '../routes/config/+layout.server';
import { actions as inviteActions, load as invitePage } from '../routes/invite/+page.server';
import { verifyJwt } from '$lib/server/auth';
import invitation from '../../tests/contracts/invitation.json';
import invalid from '../../tests/contracts/invitation-invalid.json';
import account from '../../tests/contracts/auth-password.json';

// #1527: the page «Benutzer» of the Administrators, against the backend's answers (tests/contracts)
const answering = (status: number, body: object) => {
	const calls: { url: string; init?: RequestInit }[] = [];
	const fetch = (async (url: string, init?: RequestInit) => {
		calls.push({ url, init });
		return Response.json(body, { status });
	}) as typeof globalThis.fetch;
	return { fetch, calls };
};
const form = (fields: Record<string, string>) => {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) data.set(name, value);
	return data;
};
const ORIGIN = 'https://dwello.example.ch';

describe('Benutzer (#1527)', () => {
	it('sagt, wenn der angemeldete Administrator der einzige aktive ist', async () => {
		expect(
			(await loadUsers(answering(200, users).fetch, 'verwalter@example.com')).lastAdministrator
		).toBe(true);
		expect(
			(await loadUsers(answering(200, users).fetch, 'anna@example.ch')).lastAdministrator
		).toBe(false);
	});

	// #1688: the help of «E-Mail-Adresse» names Google only where this installation offers it
	it('sagt der Seite, ob Dwello die Anmeldung mit Google anbietet', async () => {
		expect((await loadUsers(answering(200, users).fetch, 'verwalter@example.com')).google).toBe(
			true
		);
		const clientId = env.OAUTH_GOOGLE_CLIENT_ID;
		env.OAUTH_GOOGLE_CLIENT_ID = '';
		try {
			expect((await loadUsers(answering(200, users).fetch, 'verwalter@example.com')).google).toBe(
				false
			);
		} finally {
			env.OAUTH_GOOGLE_CLIENT_ID = clientId;
		}
	});

	it('gibt nach dem Hinzufügen den Einladungslink dieser Installation', async () => {
		const { fetch, calls } = answering(201, added);
		const result = await addUser(fetch, form({ email: 'neu@example.ch', role: 'manager' }), ORIGIN);
		expect(JSON.parse(String(calls[0].init?.body))).toEqual({
			email: 'neu@example.ch',
			role: 'manager'
		});
		expect(result).toEqual({
			added: 'neu@example.ch',
			link: { email: 'neu@example.ch', url: `${ORIGIN}/invite?token=${added.invitation}` }
		});
	});

	it('gibt einen neuen Einladungslink für einen Benutzer', async () => {
		const { fetch, calls } = answering(200, added);
		const result = await newInvitation(fetch, form({ id: added.id }), ORIGIN);
		expect(calls[0].url).toMatch(new RegExp(`/api/v1/users/${added.id}/invitation$`));
		expect(result).toEqual({
			link: { email: added.email, url: `${ORIGIN}/invite?token=${added.invitation}` }
		});
	});

	it('bestätigt eine neue Rolle und einen deaktivierten Zugang in Worten', async () => {
		const role = await changeUser(
			answering(200, changed).fetch,
			form({ id: added.id, role: 'administrator' })
		);
		expect(role).toEqual({ changed: 'neu@example.ch hat jetzt die Rolle «Administrator».' });
		const { fetch, calls } = answering(200, { ...changed, role: 'manager', active: false });
		const state = await changeUser(fetch, form({ id: added.id, active: 'false' }));
		expect(JSON.parse(String(calls[0].init?.body))).toEqual({ active: false });
		expect(state).toEqual({
			changed:
				'Der Zugang von neu@example.ch ist deaktiviert. Ist die Person noch angemeldet, endet ihre Sitzung bei ihrem nächsten Schritt in Dwello.'
		});
	});

	it('sagt beim letzten Administrator, warum die Änderung nicht geht', async () => {
		const result = await changeUser(
			answering(409, lastAdministrator).fetch,
			form({ id: added.id, active: 'false' })
		);
		expect(result).toMatchObject({
			status: 409,
			data: {
				error:
					'Dwello braucht immer mindestens einen aktiven Administrator. Geben Sie zuerst einem anderen aktiven Benutzer die Rolle «Administrator».'
			}
		});
	});

	// #1533
	it('entfernt einen deaktivierten Benutzer und sagt es mit seiner Adresse', async () => {
		const calls: { url: string; init?: RequestInit }[] = [];
		const fetch = (async (url: string, init?: RequestInit) => {
			calls.push({ url, init });
			return new Response(null, { status: 204 });
		}) as typeof globalThis.fetch;
		const result = await removeUser(fetch, form({ id: added.id, email: added.email }));
		expect(calls[0]).toMatchObject({
			url: expect.stringMatching(new RegExp(`/api/v1/users/${added.id}$`)),
			init: { method: 'DELETE' }
		});
		expect(result).toEqual({
			changed: 'neu@example.ch steht nicht mehr in der Liste der Benutzer.'
		});
	});
});

// #1527, #1533: the settings pages of the Administrators refuse a Verwalter; the daily work stays open to him
const asRole = (role: 'administrator' | 'manager', path: string) =>
	load({
		locals: {
			user: { sub: 's', email: 'v@example.com', name: 'V', provider: 'local', signedInAt: 0, role }
		},
		url: new URL(`http://localhost${path}`)
	} as never);

const ADMINISTRATOR_PAGES = [
	'/config/users',
	'/config/sender',
	'/config/ki',
	'/config/access-keys',
	'/config/audit-log',
	'/config/backup'
];

describe('Seiten der Administratoren (#1527)', () => {
	it.each(ADMINISTRATOR_PAGES)('verweigert %s einem Verwalter mit 403', (path) => {
		expect(() => asRole('manager', path)).toThrow(expect.objectContaining({ status: 403 }));
	});

	it.each(ADMINISTRATOR_PAGES)('öffnet %s einem Administrator', (path) => {
		expect(() => asRole('administrator', path)).not.toThrow();
	});

	it.each(['/config', '/config/categories', '/config/kinder'])(
		'öffnet %s einem Verwalter',
		(path) => {
			expect(() => asRole('manager', path)).not.toThrow();
		}
	);
});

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
			result: await inviteActions.default({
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
		expect(await invitePage({ url, fetch } as never)).toEqual({
			email: 'neu@example.ch',
			invalid: null
		});
		expect(calls[0].url).toMatch(new RegExp(`/api/v1/invitations/${TOKEN}$`));
	});

	it('sagt bei einem Link, der nicht mehr gilt, was zu tun ist', async () => {
		expect(await invitePage({ url, fetch: backend(404, invalid).fetch } as never)).toEqual({
			email: null,
			invalid:
				'Dieser Link gilt nicht mehr. Bitten Sie die Person, die Ihnen den Link gegeben hat, oder eine andere Person, die Dwello verwaltet, um einen neuen.'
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
