/**
 * #1527: the role of the signed-in person, and the routes only an Administrator may call (the settings decided in
 * #1515 and #1533, the exports, the users); checked for every request with a session (auth.ts), before its body.
 * Also whether the session of a Konto mit Passwort still holds (#576)
 */

import { eq, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import type { Role } from '../api/user';
import { localAccounts, users } from '../db/schema';
import { actFor } from '../services/acting-user';
import { recordAudit } from '../services/audit-log.service';
import { refusal, type Refusal } from '../services/coded-error';

/** A session of a Konto mit Passwort holds while the account exists and its password was not set again after it began */
export async function localSessionHolds(sub: string, issuedAt: number): Promise<boolean> {
	const id = sub.replace(/^local:/, '');
	if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
	const [account] = await db.select({ changed: localAccounts.passwordChangedAt }).from(localAccounts).where(eq(localAccounts.id, id));
	return !!account && Math.floor(account.changed.getTime() / 1000) <= issuedAt;
}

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
const READS_OF_A_VIEWER = /^((GET|HEAD|OPTIONS) |POST \/api\/v1\/(audit-log\/logins|reports\/pdf)\/?$)/;

/** The person's row, created at the first request. The operator's ALLOWED_EMAILS (frontend) stays the outer limit; an
 * account it lets in without a row gets one: in the public demo (ALLOWED_EMAILS=*) as Verwalter, otherwise, and always
 * for a Konto mit Passwort (the operator's or the setup's), as Administrator: the operator named the address (or it is
 * development, with no list) */
async function sessionUser(email: string, provider: string): Promise<{ role: Role; active: boolean }> {
	const address = email.trim().toLowerCase();
	actFor(address); // #1529: the Protokoll names the user; an AI program's call names its Zugangsschlüssel itself (mcp.ts)
	// one query per request (#1533, P2 ratchet): an Einladungslink that ran out is forgotten on the way (privacy statement)
	const [found] = (
		await db.execute(
			sql`with cleared as (update users set invitation_hash = null, invitation_expires_at = null where invitation_expires_at <= now())
				select role, active from users where email = ${address}`
		)
	).rows as { role: Role; active: boolean }[];
	if (found) return found;
	const demoVisitor = provider !== 'local' && process.env.ALLOWED_EMAILS?.trim() === '*';
	const role = demoVisitor ? 'manager' : 'administrator';
	const [entered] = await db.insert(users).values({ email: address, role }).onConflictDoNothing().returning({ id: users.id });
	// #1529 (Fachprüfung 1529-1 V-1): entered by Dwello at the person's first sign-in, so the entry names that person
	if (entered) await recordAudit('user_added_sign_in', { email: address, role }, db, address);
	const [user] = await db.select({ role: users.role, active: users.active }).from(users).where(eq(users.email, address));
	return user;
}

/** The role for the request (`METHOD /route`), or its refusal: a deactivated user's session ends (401), a Verwalter is
 * refused an Administrator's route (403), a Betrachter every change (403, #1528). An AI program with a Zugangsschlüssel
 * only reads, with a Verwalter's rights */
export async function roleFor(session: { email: string; provider: string }, request: string): Promise<Role | [401 | 403, Refusal]> {
	const person = session.provider === 'access-key' ? { role: 'manager' as const, active: true } : await sessionUser(session.email, session.provider);
	if (!person.active) return [401, refusal('USER_DEACTIVATED', 'This user is deactivated')];
	if (person.role !== 'administrator' && ADMINISTRATOR_ONLY.some((route) => route.test(request)))
		return [403, refusal('ADMINISTRATOR_ONLY', 'Only an Administrator may do this')];
	if (person.role === 'viewer' && !READS_OF_A_VIEWER.test(request)) return [403, refusal('VIEWER_READ_ONLY', 'A Betrachter only reads')];
	return person.role;
}
