import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { backendMessage, type BackendError } from '$lib/backend-error';
import { startSession } from './password-login';

type Fetch = typeof fetch;

// #1527: the Einladungslink an Administrator handed over; the token goes to the backend only
const INVITATIONS = `${process.env.BACKEND_URL || 'http://localhost:3001'}/api/v1/invitations`;
const invitationUrl = (token: string | null) => `${INVITATIONS}/${encodeURIComponent(token ?? '')}`;

/** The backend's answer; none at all counts as a failure of the server (502) */
const answer = (request: Promise<Response>) =>
	request.then(
		async (response) => ({
			ok: response.ok,
			status: response.status,
			body: await response.json().catch(() => null)
		}),
		() => ({ ok: false, status: 502, body: null })
	);
const refusal = (body: unknown) => backendMessage(body as BackendError, m.login_error_failed());

/** The address the link sets the password for, or why the link no longer holds */
export async function invitationPage(fetch: Fetch, url: URL) {
	const { ok, body } = await answer(fetch(invitationUrl(url.searchParams.get('token'))));
	return ok
		? { email: (body as { email: string }).email, invalid: null }
		: { email: null, invalid: refusal(body) };
}

/** The password set through the link; then signed in, as after the sign-in with a password */
export async function acceptInvitation(fetch: Fetch, cookies: Cookies, url: URL, form: FormData) {
	const [password, repeat] = ['password', 'repeat'].map((name) => String(form.get(name) ?? ''));
	if (password !== repeat) return fail(400, { error: m.setup_error_repeat() });
	const { ok, status, body } = await answer(
		fetch(invitationUrl(url.searchParams.get('token')), {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ password })
		})
	);
	if (!ok) return fail(status, { error: refusal(body) });
	await startSession(body, fetch, cookies);
	redirect(303, '/dashboard');
}
