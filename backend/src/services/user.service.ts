/**
 * #1527: the users page of the Administrator: list, add, a new Einladungslink
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { CodedError } from './coded-error';
import { invitation } from './invitation.service';
import { insertUserRecorded, shown } from './user-audit';
import { UNUSABLE_EMAIL, usableEmail } from './local-account.service';

const normal = (email: string) => email.trim().toLowerCase();

export const listUsers = () => db.select(shown).from(users).orderBy(users.email);

export async function addUser(email: string, role: Role) {
	if (!usableEmail(email)) throw new CodedError('EMAIL_UNUSABLE', UNUSABLE_EMAIL);
	const { token, set } = invitation();
	const user = await insertUserRecorded({ email: normal(email), role, ...set }); // #1529: with its Protokoll entry
	if (!user) throw new CodedError('USER_EXISTS', 'This e-mail address is already in the list');
	return { ...user, invitation: token };
}

export async function newInvitation(id: string) {
	const { token, set } = invitation();
	const [user] = await db.update(users).set({ ...set, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown);
	return user && { ...user, invitation: token };
}
