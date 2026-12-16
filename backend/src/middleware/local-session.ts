/**
 * #576: whether the session of a Konto mit Passwort still holds; checked for every request with a session (auth.ts)
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { localAccounts } from '../db/schema';

/** A session of a Konto mit Passwort holds while the account exists and its password was not set again: the one it
 * checked (`version`, its passwordChangedAt in ms), or for a session from before the version, none after it began */
export async function localSessionHolds(sub: string, issuedAt: number, version?: number): Promise<boolean> {
	const id = sub.replace(/^local:/, '');
	if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
	const [account] = await db.select({ changed: localAccounts.passwordChangedAt }).from(localAccounts).where(eq(localAccounts.id, id));
	if (!account) return false;
	return version === undefined ? Math.floor(account.changed.getTime() / 1000) <= issuedAt : account.changed.getTime() === version;
}
