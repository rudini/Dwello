import { error, fail } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { backendMessage } from '$lib/backend-error';
import { roleName } from '$lib/roles';
import { clearAuthCookies } from '$lib/server/auth';
import { getConfiguredProviders } from '$lib/server/oauth';
import { JWTError } from '$lib/server/error-handler';
import type { Role } from '../../../backend/src/api/user';

// #1527: the roles of a user; what a Verwalter may not do, the backend refuses as well
export type { Role };

// #1527: the page «Benutzer» of the Administrators. A new Einladungslink comes back once, from the action that made it
const API = () => `${process.env.BACKEND_URL || 'http://localhost:3001'}/api/v1/users`;
type Fetch = typeof globalThis.fetch;

type User = { id: string; email: string; role: Role; active: boolean };

/** The users, and whether the signed-in Administrator is the only active one (the page says why it keeps the role) */
export async function loadUsers(fetch: Fetch, self: string) {
	const response = await fetch(API());
	if (!response.ok)
		error(response.status, m.record_not_loaded({ record: m.settings_users_title() }));
	const users = (await response.json()).data as User[];
	const administrators = users.filter((user) => user.role === 'administrator' && user.active);
	return {
		users,
		self,
		google: getConfiguredProviders().includes('google'), // #1688: the help names Google only where it is offered
		lastAdministrator: administrators.length === 1 && administrators[0].email === self
	};
}

const send = (fetch: Fetch, method: string, path: string, body?: object) =>
	fetch(`${API()}${path}`, {
		method,
		headers: { 'content-type': 'application/json' },
		body: body && JSON.stringify(body)
	});

// #1528: a value the page does not offer gives the default, Verwalter
const role = (form: FormData): Role =>
	(['administrator', 'viewer'] as const).find((name) => name === form.get('role')) ?? 'manager';
const invitation = (origin: string, token: string) =>
	`${origin}/invite?token=${encodeURIComponent(token)}`;

/** A refused change: the backend's reason in the UI language */
async function refused(response: Response, fields: object = {}) {
	const body = await response.json().catch(() => null);
	return fail(response.status, { ...fields, error: backendMessage(body, m.users_not_saved()) });
}

export async function addUser(fetch: Fetch, form: FormData, origin: string) {
	const email = String(form.get('email') ?? '');
	const response = await send(fetch, 'POST', '', { email, role: role(form) });
	if (!response.ok) return refused(response, { email, role: role(form) });
	const user = await response.json();
	return {
		added: user.email as string,
		link: { email: user.email as string, url: invitation(origin, user.invitation) }
	};
}

export async function newInvitation(fetch: Fetch, form: FormData, origin: string) {
	const response = await send(
		fetch,
		'POST',
		`/${encodeURIComponent(String(form.get('id')))}/invitation`
	);
	if (!response.ok) return refused(response);
	const user = await response.json();
	return { link: { email: user.email as string, url: invitation(origin, user.invitation) } };
}

/** The role or the state of a user (`active`: 'true' | 'false') */
export async function changeUser(fetch: Fetch, form: FormData) {
	const change = form.has('active')
		? { active: form.get('active') === 'true' }
		: { role: role(form) };
	const response = await send(
		fetch,
		'PATCH',
		`/${encodeURIComponent(String(form.get('id')))}`,
		change
	);
	if (!response.ok) return refused(response);
	const user = (await response.json()) as User;
	if ('role' in change)
		return { changed: m.users_role_changed({ email: user.email, role: roleName(user.role) }) };
	return {
		changed: user.active
			? m.users_activated({ email: user.email })
			: m.users_deactivated({ email: user.email })
	};
}

/** #1533: a deactivated user, with his Konto mit Passwort; the backend refuses an active one (USER_ACTIVE) */
export async function removeUser(fetch: Fetch, form: FormData) {
	const response = await send(fetch, 'DELETE', `/${encodeURIComponent(String(form.get('id')))}`);
	if (!response.ok) return refused(response);
	return { changed: m.users_removed({ email: String(form.get('email') ?? '') }) };
}


// #1527, #1688: the refusals the page «Anmelden» explains (login-flow.ts)
const ENDED: Record<string, 'deactivated' | 'not_added'> = {
	USER_DEACTIVATED: 'deactivated',
	USER_NOT_ADDED: 'not_added'
};

/** The signed-in person's role, asked of the backend on every page; `ended`: the backend no longer takes the session
 * (`reason`: deactivated by an Administrator, or not added by one). A backend that does not answer gives the fewest
 * rights, and the page says it */
export async function sessionRole(
	fetch: typeof globalThis.fetch
): Promise<{ role: Role } | { ended: true; reason?: 'deactivated' | 'not_added' }> {
	let response: Response | null;
	try {
		response = await fetch(`${API()}/me`);
	} catch {
		response = null;
	}
	if (response?.status === 401)
		return {
			ended: true,
			reason: ENDED[((await response.json()) as { code?: string }).code ?? '']
		};
	return { role: response?.ok ? ((await response.json()) as { role: Role }).role : 'manager' };
}

/** #1505: the BFF only checks a session's signature; the backend knows whether it was ended (a new password, a deleted
 * or deactivated account). An ended one ends here as well: its cookies go, and it is no longer renewed or shown */
export async function requireLiveSession(fetch: Fetch, cookies: Parameters<typeof clearAuthCookies>[0]) {
	if (!('ended' in (await sessionRole(fetch)))) return;
	clearAuthCookies(cookies);
	throw new JWTError('Session ended', 401);
}

/** The pages of the Administrator: user management and the settings decided for the role (#1527) */
export function requireAdministrator(locals: App.Locals) {
	if (locals.user?.role !== 'administrator') error(403, m.admin_only_page());
}
