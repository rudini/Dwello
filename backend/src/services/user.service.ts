/**
 * #1527: the users page of the Administrator: add, change, deactivate, and the Einladungslink to set a password
 */

import { createHash, randomBytes } from 'crypto';
import { and, eq, gt, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { localAccounts, users, type Role } from '../db/schema';
import { CodedError } from './coded-error';
import { setLocalAccount, UNUSABLE_EMAIL, usableEmail } from './local-account.service';

const normal = (email: string) => email.trim().toLowerCase();

const shown = { id: users.id, email: users.email, role: users.role, active: users.active };

export const listUsers = () => db.select(shown).from(users).orderBy(users.email);

const INVITATION_DAYS = 7;
const invitationHash = (token: string) => createHash('sha256').update(token).digest('hex');

/** A new Einladungslink for the user, valid 7 days and once; it replaces the one before. Only the hash is kept */
const invitation = () => {
	const token = randomBytes(32).toString('base64url');
	return { token, set: { invitationHash: invitationHash(token), invitationExpiresAt: new Date(Date.now() + INVITATION_DAYS * 86_400_000) } };
};

export async function addUser(email: string, role: Role) {
	if (!usableEmail(email)) throw new CodedError('EMAIL_UNUSABLE', UNUSABLE_EMAIL);
	const { token, set } = invitation();
	const [user] = await db.insert(users).values({ email: normal(email), role, ...set }).onConflictDoNothing().returning(shown);
	if (!user) throw new CodedError('USER_EXISTS', 'This e-mail address is already in the list');
	return { ...user, invitation: token };
}

export async function newInvitation(id: string) {
	const { token, set } = invitation();
	const [user] = await db.update(users).set({ ...set, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown);
	return user && { ...user, invitation: token };
}

/** Role or state of a user; never the last active Administrator's (refused with LAST_ADMINISTRATOR) */
export const changeUser = (id: string, change: { role?: Role; active?: boolean }) =>
	db.transaction(async (tx) => {
		// one change at a time, so two Administrators cannot each give up the role in parallel
		await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('dwello.users'))`);
		const admins = await tx.select({ id: users.id }).from(users).where(and(eq(users.role, 'administrator'), eq(users.active, true)));
		if (leavesNoAdministrator(admins.map((admin) => admin.id), id, change))
			throw new CodedError('LAST_ADMINISTRATOR', 'Dwello needs at least one active Administrator');
		const [user] = await tx.update(users).set({ ...change, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown);
		return user;
	});

/** Whether changing user `id` would leave Dwello without an active Administrator (`activeAdministrators`: their ids) */
export const leavesNoAdministrator = (activeAdministrators: string[], id: string, change: { role?: Role; active?: boolean }) =>
	activeAdministrators.length === 1 && activeAdministrators[0] === id && (change.role === 'verwalter' || change.active === false);

const invalidInvitation = () => new CodedError('INVITATION_INVALID', 'This link is no longer valid');

const invitedBy = (token: string) =>
	and(eq(users.invitationHash, invitationHash(token)), gt(users.invitationExpiresAt, new Date()), eq(users.active, true));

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
			.set({ invitationHash: null, invitationExpiresAt: null, updatedAt: new Date() })
			.where(invitedBy(token))
			.returning({ email: users.email });
		if (!user) throw invalidInvitation();
		await setLocalAccount(user.email, password, tx);
		const [account] = await tx.select({ id: localAccounts.id }).from(localAccounts).where(eq(localAccounts.email, user.email));
		return { sub: `local:${account.id}`, email: user.email, name: user.email };
	});
