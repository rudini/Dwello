/**
 * Konto mit Passwort (#576): the account the Betreiber creates with `bun run account`, and the check of a sign-in.
 * The password is kept only as Argon2id hash (Bun.password); after 5 failed attempts sign-in is locked for 15
 * minutes (Sperre). An unknown address is refused and locked like a wrong password (#1701), a known browser counts
 * for itself (known-browser.service.ts).
 */

import { and, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/connection';
import { localAccounts, users } from '../db/schema';
import { CodedError } from './coded-error';
import { browserToken, checkCounted, knownBrowser, LOCK_MS, MAX_FAILED_ATTEMPTS } from './known-browser.service';

export const MIN_PASSWORD_LENGTH = 8;

// a hash to check unknown addresses against, so they take as long as a known one
const unknownHash = Bun.password.hash('unknown-account');

const normal = (email: string) => email.trim().toLowerCase();

// the session check (middleware/auth.ts) takes only these addresses: any other account could never use Dwello (code review 576 C-8)
export const usableEmail = (email: string) => z.string().email().safeParse(normal(email)).success;
export const UNUSABLE_EMAIL = 'Diese E-Mail-Adresse kann Dwello nicht verwenden. Geben Sie eine Adresse wie name@example.ch ein.';

/** The database, or a transaction of it (the setup, #577) */
type Executor = Pick<typeof db, 'select' | 'insert'>;

export async function setLocalAccount(email: string, password: string, executor: Executor = db): Promise<void> {
	if (!usableEmail(email)) throw new CodedError('EMAIL_UNUSABLE', UNUSABLE_EMAIL);
	if (password.length < MIN_PASSWORD_LENGTH)
		throw new CodedError('PASSWORD_TOO_SHORT', `Das Passwort braucht mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`, {
			min: MIN_PASSWORD_LENGTH
		});
	const passwordHash = await Bun.password.hash(password);
	// a new password also lifts a Sperre: the same command resets both
	await executor
		.insert(localAccounts)
		.values({ email: normal(email), passwordHash, passwordChangedAt: new Date() })
		.onConflictDoUpdate({
			target: localAccounts.email,
			set: { passwordHash, failedAttempts: 0, lockedUntil: null, passwordChangedAt: new Date(), updatedAt: new Date() }
		});
}

export async function deleteLocalAccount(email: string): Promise<boolean> {
	return (await db.delete(localAccounts).where(eq(localAccounts.email, normal(email))).returning()).length > 0;
}

export async function hasLocalAccount(executor: Executor = db): Promise<boolean> {
	return (await executor.select({ id: localAccounts.id }).from(localAccounts).limit(1)).length > 0;
}

/** The account the BFF puts into the session; `passwordVersion`: the password it checked (its passwordChangedAt in ms),
 * so a password set meanwhile ends the session (middleware/local-session.ts) */
export type SignedIn = { sub: string; email: string; name: string; passwordVersion: number; browser?: string };

/** The account the BFF puts into the session with the token of this browser (#1701), or a refusal:
 * INVALID_CREDENTIALS, ACCOUNT_LOCKED with the end; `browser`: the token of a known browser */
export async function checkPassword(email: string, password: string, browser?: string): Promise<SignedIn> {
	const address = normal(email);
	const [account] = await db.select().from(localAccounts).where(eq(localAccounts.email, address));
	// #1701: an address without an account is counted and locked like one with, so the answer tells no one which has one
	if (!account)
		return checkCounted<SignedIn>(
			`address:${address}`,
			async () => {
				await Bun.password.verify(password, await unknownHash);
				return false as const;
			},
			refusal(address)
		);
	const nonce = knownBrowser(passwordOf(account), browser);
	if (nonce)
		return checkCounted(`browser:${nonce}`, async () => (await Bun.password.verify(password, account.passwordHash)) && signedIn(account, nonce), refusal(address));
	// the attempt is counted, and the account locked at the limit, in one statement before the password is checked:
	// parallel attempts can neither stay below the limit nor get past a lock another one just set (code review 576 C-1);
	// a run out lock starts the count anew
	const now = Date.now();
	const at = sql`${new Date(now).toISOString()}::timestamptz`;
	const until = new Date(now + LOCK_MS);
	const count = sql`CASE WHEN ${localAccounts.lockedUntil} <= ${at} THEN 1 ELSE ${localAccounts.failedAttempts} + 1 END`;
	const [attempt] = await db
		.update(localAccounts)
		.set({
			failedAttempts: count,
			lockedUntil: sql`CASE WHEN ${count} >= ${MAX_FAILED_ATTEMPTS} THEN ${until.toISOString()}::timestamptz END`
		})
		.where(and(eq(localAccounts.id, account.id), or(isNull(localAccounts.lockedUntil), lte(localAccounts.lockedUntil, at))))
		.returning({ failedAttempts: localAccounts.failedAttempts, lockedUntil: localAccounts.lockedUntil });
	if (!attempt) {
		const [row] = await db
			.select({ lockedUntil: localAccounts.lockedUntil })
			.from(localAccounts)
			.where(eq(localAccounts.id, account.id));
		// a correct password lifted the lock in between, or the account is gone (code review C-2): asked anew
		if (!row?.lockedUntil || row.lockedUntil.getTime() <= now) return checkPassword(email, password);
		throw locked(row.lockedUntil, address);
	}
	if (await Bun.password.verify(password, account.passwordHash)) return signedIn(account);
	console.warn('[auth] Anmeldung mit Passwort abgelehnt', { email: address, failedAttempts: attempt.failedAttempts });
	// the attempt that locks says so at once (persona Dr. Weber 576 P-1)
	if (attempt.lockedUntil) {
		console.warn('[auth] Konto mit Passwort gesperrt', { email: address, until: until.toISOString() });
		throw locked(attempt.lockedUntil, address);
	}
	throw invalid();
}

/** The account and its password version a browser token is bound to: a new password makes every browser unknown
 * (security review 1701) */
const passwordOf = (account: typeof localAccounts.$inferSelect) => `${account.id}:${account.passwordChangedAt.getTime()}`;

const invalid = () => new CodedError('INVALID_CREDENTIALS', 'E-Mail-Adresse oder Passwort stimmen nicht.');

/** #1701: the refusal of an attempt counted in memory (known-browser.service.ts), with the end of a lock */
const refusal = (email: string) => (until?: Date) => {
	console.warn('[auth] Anmeldung mit Passwort abgelehnt', { email });
	return until ? locked(until, email) : invalid();
};

/** A right password: the account counts anew, and the BFF gets the token of this browser */
async function signedIn(account: typeof localAccounts.$inferSelect, nonce?: string): Promise<SignedIn> {
	await db.update(localAccounts).set({ failedAttempts: 0, lockedUntil: null }).where(eq(localAccounts.id, account.id));
	// #1527: only to whoever knows the password: this person may no longer use Dwello
	const [user] = await db.select({ active: users.active }).from(users).where(eq(users.email, account.email));
	if (user && !user.active) throw new CodedError('USER_DEACTIVATED', 'This user is deactivated');
	return {
		sub: `local:${account.id}`,
		email: account.email,
		name: account.email,
		passwordVersion: account.passwordChangedAt.getTime(),
		browser: browserToken(passwordOf(account), nonce)
	};
}

function locked(until: Date, email: string) {
	console.warn('[auth] Anmeldung mit Passwort gesperrt', { email, until: until.toISOString() });
	return new CodedError('ACCOUNT_LOCKED', 'Die Anmeldung ist nach mehreren Fehlversuchen gesperrt.', { until: until.toISOString() });
}
