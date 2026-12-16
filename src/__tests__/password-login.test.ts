import { describe, it, expect, vi } from 'vitest';
import { actions, load } from '../routes/login/+page.server';
import { POST as refresh } from '../routes/auth/refresh/+server';
import { verifyJwt } from '$lib/server/auth';
import { isAllowed } from '$lib/server/allowed-emails';
import available from '../../tests/contracts/auth-password-available.json';
import account from '../../tests/contracts/auth-password.json';
import invalid from '../../tests/contracts/auth-password-invalid.json';
import locked from '../../tests/contracts/auth-password-locked.json';
import me from '../../tests/contracts/users-me.json';
import deactivated from '../../tests/contracts/user-deactivated.json';

// Konto mit Passwort (#576): the sign-in page asks the backend, issues the session itself, and names a Sperre's end
type Backend = (url: string, init?: RequestInit) => Response;

const cookieJar = () => {
	const jar = new Map<string, string>();
	const options = new Map<string, object>();
	return {
		jar,
		options,
		cookies: {
			set: (name: string, value: string, set: object = {}) => (jar.set(name, value), options.set(name, set)),
			get: (name: string) => jar.get(name),
			delete: (name: string) => jar.delete(name)
		}
	};
};

const open = (page: string, backend: Backend = () => Response.json(available)) =>
	load({
		url: new URL(page),
		fetch: async (url: string, init?: RequestInit) => backend(url, init)
	} as never) as Promise<Record<string, unknown>>;

async function signIn(backend: Backend, redirectTo = '', device?: string) {
	const { jar, options, cookies } = cookieJar();
	if (device) jar.set('dwello_device', device);
	const body = new FormData();
	body.set('email', 'helga@example.ch');
	body.set('password', 'ein-Passwort');
	if (redirectTo) body.set('redirectTo', redirectTo);
	const calls: { url: string; init?: RequestInit }[] = [];
	const fetch = async (url: string, init?: RequestInit) => {
		calls.push({ url, init });
		return backend(url, init);
	};
	let result: unknown;
	try {
		result = await actions.password({
			request: new Request('http://localhost/login', { method: 'POST', body }),
			cookies,
			fetch
		} as never);
	} catch (thrown) {
		result = thrown;
	}
	return { result, jar, options, calls };
}

const answering =
	(status: number, json: object): Backend =>
	(url) =>
		url.endsWith('/audit-log/logins')
			? new Response(null, { status: 201 })
			: Response.json(json, { status });

describe('Anmeldeseite mit Konto mit Passwort', () => {
	it('bietet das Passwort an, wenn es ein Konto mit Passwort gibt', async () => {
		expect((await open('http://localhost:3000/login')).password).toBe(true);
	});

	it('bietet kein Passwort an, wenn das Backend nicht antwortet', async () => {
		expect(
			(await open('http://localhost:3000/login', () => new Response(null, { status: 500 })))
				.password
		).toBe(false);
	});

	it.each([
		['http://homeserver.local:3000/login', true],
		['http://192.168.1.20:3000/login', true],
		['http://localhost:3000/login', false],
		['http://127.0.0.1:3000/login', false],
		['https://dwello.example.ch/login', false]
	])('warnt bei %s vor einer unverschlüsselten Verbindung: %s', async (page, insecure) => {
		expect((await open(page)).insecure).toBe(insecure);
	});
});

describe('Anmeldung mit Passwort', () => {
	it('stellt die Sitzung mit dem Konto aus, protokolliert sie und führt zur verlangten Seite', async () => {
		const { result, jar, calls } = await signIn(answering(200, account), '/buildings');

		expect(result).toMatchObject({ status: 303, location: '/buildings' });
		const session = await verifyJwt(jar.get('dwello_session')!);
		expect(session).toMatchObject({
			sub: account.sub,
			email: account.email,
			name: account.email,
			provider: 'local',
			pwv: account.passwordVersion // a password set meanwhile ends the session (backend local-session.ts)
		});
		expect(session).not.toHaveProperty('passwordVersion');
		expect(jar.get('dwello_xsrf')).toBeTruthy();
		const audit = calls.find((call) => call.url.endsWith('/api/v1/audit-log/logins'));
		expect(JSON.parse(String(audit?.init?.body))).toEqual({ provider: 'local' });
		expect(JSON.parse(String(calls[0].init?.body))).toEqual({
			email: 'helga@example.ch',
			password: 'ein-Passwort'
		});
	});

	it('schreibt die Anmeldung mit Kennung und E-Mail-Adresse ins Protokoll des Servers', async () => {
		const info = vi.spyOn(console, 'info').mockImplementation(() => {});
		try {
			await signIn(answering(200, account));

			const lines = info.mock.calls.map(([line]) => JSON.parse(String(line)));
			expect(lines).toContainEqual(
				expect.objectContaining({
					context: expect.objectContaining({
						event: 'login_complete',
						provider: 'local',
						userId: account.sub,
						email: account.email
					})
				})
			);
		} finally {
			info.mockRestore();
		}
	});

	// code review 576 C-2: the backend ends the sessions from before a new password by the time of the sign-in
	it('behält beim Verlängern der Sitzung die Zeit der Anmeldung und die Fassung des Passworts', async () => {
		vi.useFakeTimers({ now: new Date('2026-10-21T10:00:00Z'), toFake: ['Date'] });
		try {
			const { jar } = await signIn(answering(200, account));
			const signedInAt = (await verifyJwt(jar.get('dwello_session')!)).auth_time;
			vi.setSystemTime(new Date('2026-10-21T10:50:00Z'));
			const cookies = {
				set: (name: string, value: string) => jar.set(name, value),
				get: (name: string) => jar.get(name),
				delete: () => {}
			};
			const request = new Request('http://localhost/auth/refresh', {
				method: 'POST',
				headers: { 'X-XSRF-TOKEN': jar.get('dwello_xsrf')! }
			});

			const fetch = async () => Response.json(me); // the backend still takes the session (#1505)
			expect((await refresh({ request, cookies, fetch } as never)).status).toBe(200);

			const renewed = await verifyJwt(jar.get('dwello_session')!);
			expect(signedInAt).toBe(Date.parse('2026-10-21T10:00:00Z') / 1000);
			expect(renewed.iat).toBe(Date.parse('2026-10-21T10:50:00Z') / 1000);
			expect(renewed.auth_time).toBe(signedInAt);
			expect(renewed.pwv).toBe(account.passwordVersion);
			expect(renewed.signed_in_at).toBe(signedInAt); // the backend ends sessions from before a deactivation by it
		} finally {
			vi.useRealTimers();
		}
	});

	it('führt nur zu Seiten von Dwello', async () => {
		// a path the URL resolves to «//host» leaves Dwello as well
		for (const target of ['//boese.example', '/.//boese.example', '/x/..//boese.example'])
			expect({ target, result: (await signIn(answering(200, account), target)).result }).toMatchObject({
				target,
				result: { location: '/dashboard' }
			});
	});

	it('sagt bei falschem Passwort, was geschah und was zu tun ist', async () => {
		const { result, jar } = await signIn(answering(401, invalid));

		expect(result).toMatchObject({
			status: 400,
			data: {
				error:
					'E-Mail-Adresse oder Passwort stimmen nicht. Prüfen Sie Ihre Eingabe und versuchen Sie es erneut.',
				email: 'helga@example.ch'
			}
		});
		expect(jar.has('dwello_session')).toBe(false);
	});

	it.each([
		['', 'ein-Passwort'],
		['   ', 'ein-Passwort'],
		['helga@example.ch', '']
	])(
		'nennt leere Felder (E-Mail «%s», Passwort «%s») eine falsche Eingabe, ohne das Backend zu fragen',
		async (email, password) => {
			const body = new FormData();
			body.set('email', email);
			body.set('password', password);
			const calls: string[] = [];
			const fetch = async (url: string) => (calls.push(url), Response.json(account));

			const result = await actions.password({
				request: new Request('http://localhost/login', { method: 'POST', body }),
				cookies: cookieJar().cookies,
				fetch
			} as never);

			expect(result).toMatchObject({
				status: 400,
				data: {
					error:
						'E-Mail-Adresse oder Passwort stimmen nicht. Prüfen Sie Ihre Eingabe und versuchen Sie es erneut.'
				}
			});
			expect(calls).toEqual([]);
		}
	);

	it('nennt bei einer Sperre die Uhrzeit in der Schweiz', async () => {
		const { result } = await signIn(answering(423, locked));

		expect(result).toMatchObject({
			status: 423,
			data: {
				error:
					'Nach mehreren Fehlversuchen ist die Anmeldung gesperrt bis 14:45 Uhr. Versuchen Sie es danach erneut, oder lassen Sie die Sperre vom Betreiber Ihrer Dwello-Installation aufheben.'
			}
		});
	});

	// #1527: the backend says so only after the right password
	it('sagt einem deaktivierten Benutzer, dass sein Zugang deaktiviert ist, und meldet ihn nicht an', async () => {
		const { result, jar } = await signIn(answering(403, deactivated));

		expect(result).toMatchObject({
			status: 403,
			data: { error: 'Ihr Zugang zu Dwello ist deaktiviert. Wenden Sie sich an die Person, die Ihnen den Zugang gegeben hat.' }
		});
		expect(jar.has('dwello_session')).toBe(false);
	});

	it('meldet einen Fehler des Backends weder als falsches Passwort noch als Sperre', async () => {
		const { result } = await signIn(() => new Response(null, { status: 500 }));

		expect(result).toMatchObject({
			status: 502,
			data: { error: 'Die Anmeldung ist fehlgeschlagen. Bitte versuchen Sie es erneut.' }
		});
	});
});

// #1701 (decided by the product owner): the browser of a right password is known from then on (cookie «dwello_device»)
describe('Bekannter Browser', () => {
	it('merkt sich den Browser nach der richtigen Anmeldung, nur für die Anmeldeseite, 365 Tage', async () => {
		const { jar, options } = await signIn(answering(200, account));

		expect(jar.get('dwello_device')).toBe(account.browser);
		expect(options.get('dwello_device')).toMatchObject({ path: '/login', httpOnly: true, maxAge: 365 * 24 * 60 * 60 });
		expect(await verifyJwt(jar.get('dwello_session')!)).not.toHaveProperty('browser');
	});

	it('nennt dem Backend den bekannten Browser', async () => {
		const { calls } = await signIn(answering(200, account), '', 'bekannter-browser');

		expect(JSON.parse(String(calls[0].init?.body))).toMatchObject({ browser: 'bekannter-browser' });
	});
});

describe('Zugang', () => {
	it('lässt ein Konto mit Passwort auch mit ALLOWED_EMAILS zu: das Backend hat es geprüft', () => {
		const list = process.env.ALLOWED_EMAILS;
		process.env.ALLOWED_EMAILS = 'verwalter@example.com';
		try {
			expect(isAllowed({ email: 'helga@example.ch', provider: 'local' })).toBe(true);
			expect(isAllowed({ email: 'helga@example.ch', provider: 'google' })).toBe(false);
		} finally {
			process.env.ALLOWED_EMAILS = list;
		}
	});
});
