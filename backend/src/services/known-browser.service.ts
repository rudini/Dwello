/**
 * #1701 (decided by the product owner): a browser that signed in with the right password of a Konto mit Passwort is
 * known: its failed attempts count for it alone, and the lock of the account after wrong passwords from unknown
 * browsers does not stop it. Its token (cookie «dwello_device») is a random value and a check value bound to the
 * account. The counts of known browsers, and of addresses without an account, stay in memory only.
 * TODO(fachlich prüfen, #1702): the terms «Bekannter Browser», «Sitzung» and the row «Sperre (Anmeldung)».
 */
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { JWT_SECRET } from '../middleware/auth';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60_000;
/** The most counts kept: the oldest goes first, so no flood of attempts fills the memory */
const MAX_COUNTS = 10_000;

const check = (account: string, nonce: string) => createHmac('sha256', JWT_SECRET).update(`browser:${account}:${nonce}`).digest('base64url');

/** The token of a browser of this account: a new one, or the known one again */
export const browserToken = (account: string, nonce: string = randomUUID()) => `${nonce}.${check(account, nonce)}`;

/** The random value of the token when it names a browser of this account, else undefined */
export function knownBrowser(account: string, token = ''): string | undefined {
	const [nonce, given = ''] = token.split('.');
	const [left, right] = [Buffer.from(given), Buffer.from(check(account, nonce))];
	return left.length === right.length && timingSafeEqual(left, right) ? nonce : undefined;
}

const counts = new Map<string, { failed: number; until?: number }>();

/** The end of the lock of `key` while it holds */
function lockedUntil(key: string): Date | undefined {
	const until = counts.get(key)?.until ?? 0;
	return until > Date.now() ? new Date(until) : undefined;
}

/** Counts a failed attempt of `key` before its password is checked (no await between the check of the lock and this,
 * so parallel attempts cannot pass the limit); the end of the lock when this attempt reaches it */
function countFailure(key: string): Date | undefined {
	const last = counts.get(key);
	const count = last && (last.until ?? Infinity) > Date.now() ? last.failed + 1 : 1;
	const until = count >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCK_MS : undefined;
	counts.delete(key);
	counts.set(key, { failed: count, until });
	if (counts.size > MAX_COUNTS) counts.delete(counts.keys().next().value!);
	return until ? new Date(until) : undefined;
}

/** The attempt of `key` (a known browser, or an address without an account), counted before `check` asks the
 * password: what `check` gives for the right one, else the refusal from `refuse`, with the end of a lock */
export async function checkCounted<T>(key: string, check: () => Promise<T | false>, refuse: (until?: Date) => Error): Promise<T> {
	const held = lockedUntil(key);
	if (held) throw refuse(held);
	const until = countFailure(key);
	const result = await check();
	if (result === false) throw refuse(until);
	counts.delete(key); // the right password: counted anew
	return result;
}
