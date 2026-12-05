import { describe, expect, it } from 'vitest';
import { addUser, changeUser, loadUsers, newInvitation, removeUser } from '$lib/server/users';
import users from '../../tests/contracts/users.json';
import added from '../../tests/contracts/user-added.json';
import changed from '../../tests/contracts/user.json';
import lastAdministrator from '../../tests/contracts/user-last-administrator.json';
import { load } from '../routes/config/+layout.server';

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
