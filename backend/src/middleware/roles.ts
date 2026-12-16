/**
 * #1527: the role of the signed-in person, and the routes only an Administrator may call (the settings decided in
 * #1515 and #1533, the exports, the users); checked for every request with a session (auth.ts), before its body
 */

import { sql } from 'drizzle-orm';
import { db } from '../db/connection';
import type { Role } from '../api/user';
import { actingAs } from '../services/acting-user';
import { enterAtSignIn } from './first-sign-in';
import { refusal, type Refusal } from '../services/coded-error';

export { localSessionHolds } from './local-session'; // #576, for auth.ts

// `METHOD /route` (the route Elysia matched, so a slash at the end or an encoded path changes nothing, code review
// 1527-2 C-7) of every request a Verwalter may not make; api-contracts and users.pg list them route by route
const ADMINISTRATOR_ONLY = [
	/^\w+ \/api\/v1\/users(?!\/me$)(\/|$)/,
	/^\w+ \/api\/v1\/access-keys(\/|$)/,
	/^\w+ \/api\/v1\/audit-log(?!\/logins$)(\/|$)/, // every sign-in is recorded, also a Verwalter's
	/^\w+ \/api\/v1\/export(\/|$)/,
	/^\w+ \/api\/v1\/tenants\/:id\/export(\/|$)/,
	/^\w+ \/api\/v1\/local-accounts(\/|$)/,
	/^\w+ \/api\/v1\/backup(\/|$)/,
	/^(PUT|POST) \/api\/v1\/ki-settings(\/check)?\/?$/, // the invoices read the KI setting
	/^POST \/api\/v1\/ki\/model\/?$/,
	/^POST \/api\/v1\/update\/?$/,
	/^(PUT|DELETE) \/api\/v1\/config(\/|$)/ // «Absender und Konto» and «Updates»; every page reads the settings
];

// #1528: the requests a Betrachter may make: those that read, also the two that are no GET (a login's entry in the log, a
// report's PDF); every other one they may not (viewer.pg lists the routes)
// a Betrachter signs out too (#1701)
const READS_OF_A_VIEWER = /^((GET|HEAD|OPTIONS) |POST \/api\/v1\/(audit-log\/logins|reports\/pdf|auth\/logout)\/?$)/;

/** The person's row, created at the first request. The operator's ALLOWED_EMAILS (frontend) stays the outer limit; an
 * account it lets in without a row gets one: in the public demo (ALLOWED_EMAILS=*) as Verwalter, a Konto mit Passwort
 * (the operator's or the setup's) as Administrator while that account exists, any other only as an installation's first
 * Administrator (first-sign-in.ts); else none, and the request is refused until an Administrator adds it */
async function sessionUser(email: string, provider: string): Promise<{ role: Role; active: boolean; sessions_from?: Date | null } | undefined> {
	const address = actingAs(email); // #1529: the user the Protokoll names (an AI program's key is named by mcp.ts)
	// one query per request (#1533, P2 ratchet): an Einladungslink that ran out is forgotten on the way (privacy statement)
	const [found] = (
		await db.execute(
			sql`with cleared as (update users set invitation_hash = null, invitation_expires_at = null, invited_by = null where invitation_expires_at <= now())
				select role, active, sessions_from from users where email = ${address}`
		)
	).rows as { role: Role; active: boolean; sessions_from: Date | null }[];
	if (found) return found;
	const demoVisitor = provider !== 'local' && process.env.ALLOWED_EMAILS?.trim() === '*';
	return enterAtSignIn(address, demoVisitor ? 'manager' : 'administrator', provider);
}

/** The role for the request (`METHOD /route`), or its refusal: a deactivated user's session ends (401), also one that
 * began before the last deactivation of a user who is active again (`authTime`: the sign-in, in seconds), a Verwalter is
 * refused an Administrator's route (403), a Betrachter every change (403, #1528). An AI program with a Zugangsschlüssel
 * only reads, with a Verwalter's rights */
export async function roleFor(
	session: { email: string; provider: string },
	request: string,
	authTime = Infinity
): Promise<Role | [401 | 403, Refusal | { message: string }]> {
	const person = session.provider === 'access-key' ? { role: 'manager' as const, active: true } : await sessionUser(session.email, session.provider);
	if (!person && session.provider !== 'local') return [401, refusal('USER_NOT_ADDED', 'No Administrator added this user')];
	if (!person) return [401, { message: 'Invalid or expired token' }]; // removed meanwhile
	if (!person.active) return [401, refusal('USER_DEACTIVATED', 'This user is deactivated')];
	if (person.sessions_from && authTime <= Math.floor(new Date(person.sessions_from).getTime() / 1000))
		return [401, { message: 'Invalid or expired token' }]; // as an ended session of a Konto mit Passwort (auth.ts)
	if (person.role !== 'administrator' && ADMINISTRATOR_ONLY.some((route) => route.test(request)))
		return [403, refusal('ADMINISTRATOR_ONLY', 'Only an Administrator may do this')];
	if (person.role === 'viewer' && !READS_OF_A_VIEWER.test(request)) return [403, refusal('VIEWER_READ_ONLY', 'A Betrachter only reads')];
	return person.role;
}
