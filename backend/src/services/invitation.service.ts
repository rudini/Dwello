/**
 * #1527: the Einladungslink of a user: valid 7 days and once, a new one replaces the one before; Dwello keeps only its
 * SHA-256 hash. Whoever holds it sets the password of the user's Konto mit Passwort
 */

import { createHash, randomBytes } from 'crypto';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/connection';
import { localAccounts, users } from '../db/schema';
import { actingUser } from './acting-user';
import { CodedError } from './coded-error';
import { madeByAdministrator } from './grant-creator';
import { setLocalAccount } from './local-account.service';

const INVITATION_DAYS = 7;
const invitationHash = (token: string) => createHash('sha256').update(token).digest('hex');

/** A new Einladungslink for the user, valid 7 days and once; it replaces the one before. Only the hash is kept, with
 * the Administrator who made it (#1685) */
export const invitation = () => {
	const token = randomBytes(32).toString('base64url');
	const expires = new Date(Date.now() + INVITATION_DAYS * 86_400_000);
	return { token, set: { invitationHash: invitationHash(token), invitationExpiresAt: expires, invitedBy: actingUser() } };
};

/** What clears an Einladungslink: used, run out, or ended with its Administrator (#1685) */
export const noInvitation = { invitationHash: null, invitationExpiresAt: null, invitedBy: null };

const invalidInvitation = () => new CodedError('INVITATION_INVALID', 'This link is no longer valid');

const invitedBy = (token: string) =>
	and(eq(users.invitationHash, invitationHash(token)), gt(users.invitationExpiresAt, new Date()), eq(users.active, true), madeByAdministrator(users.invitedBy));

/** The address an Einladungslink sets the password for */
export async function invitationEmail(token: string) {
	const [user] = await db.select({ email: users.email }).from(users).where(invitedBy(token));
	if (!user) throw invalidInvitation();
	return user;
}

/** The password set through an Einladungslink, which then is used up; the account the BFF puts into the session */
export const acceptInvitation = (token: string, password: string) =>
	db.transaction(async (tx) => {
		const [user] = await tx
			.update(users)
			.set({ ...noInvitation, updatedAt: new Date() })
			.where(invitedBy(token))
			.returning({ email: users.email });
		if (!user) throw invalidInvitation();
		await setLocalAccount(user.email, password, tx);
		const [account] = await tx
			.select({ id: localAccounts.id, changed: localAccounts.passwordChangedAt })
			.from(localAccounts)
			.where(eq(localAccounts.email, user.email));
		return { sub: `local:${account.id}`, email: user.email, name: user.email, passwordVersion: account.changed.getTime() };
	});
