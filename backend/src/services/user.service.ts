/**
 * #1527: the users page of the Administrator: list, add, a new Einladungslink
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { recordAudit } from './audit-log.service';
import { CodedError } from './coded-error';
import { invitation } from './invitation.service';
import { UNUSABLE_EMAIL, usableEmail } from './local-account.service';

const normal = (email: string) => email.trim().toLowerCase();

export const shown = { id: users.id, email: users.email, role: users.role, active: users.active };

export const listUsers = () => db.select(shown).from(users).orderBy(users.email);

export async function addUser(email: string, role: Role) {
	if (!usableEmail(email)) throw new CodedError('EMAIL_UNUSABLE', UNUSABLE_EMAIL);
	const { token, set } = invitation();
	const user = await db.transaction(async (tx) => {
		const [inserted] = await tx.insert(users).values({ email: normal(email), role, ...set }).onConflictDoNothing().returning(shown);
		if (inserted) await recordAudit('user_added', { email: inserted.email, role }, tx); // #1529
		return inserted;
	});
	if (!user) throw new CodedError('USER_EXISTS', 'This e-mail address is already in the list');
	return { ...user, invitation: token };
}

export async function newInvitation(id: string) {
	const { token, set } = invitation();
	const [user] = await db.update(users).set({ ...set, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown);
	return user && { ...user, invitation: token };
}
