/**
 * #1527: the users page of the Administrator: list, add, a new Einladungslink, remove (#1533)
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { localAccounts, users, type Role } from '../db/schema';
import { CodedError } from './coded-error';
import { invitation } from './invitation.service';
import { UNUSABLE_EMAIL, usableEmail } from './local-account.service';

const normal = (email: string) => email.trim().toLowerCase();

export const shown = { id: users.id, email: users.email, role: users.role, active: users.active };

export const listUsers = () => db.select(shown).from(users).orderBy(users.email);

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

/** A deactivated user, with his Konto mit Passwort (#1533); an active one is deactivated first (USER_ACTIVE) */
export const removeUser = (id: string) =>
	db.transaction(async (tx) => {
		const [user] = await tx.select({ email: users.email, active: users.active }).from(users).where(eq(users.id, id));
		if (!user) return false;
		if (user.active) throw new CodedError('USER_ACTIVE', 'Only a deactivated user can be removed');
		await tx.delete(localAccounts).where(eq(localAccounts.email, user.email));
		await tx.delete(users).where(eq(users.id, id));
		return true;
	});
