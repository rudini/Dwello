/**
 * #1529: the user management with its Protokoll entries: adding, changing the role, deactivating, reactivating, and a
 * user Dwello enters itself at the first sign-in; each with the user's e-mail address and role
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { recordAudit } from './audit-log.service';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const shown = { id: users.id, email: users.email, role: users.role, active: users.active };

/** The new user (none when the address is taken), recorded as added by the signed-in Administrator */
export const insertUserRecorded = (values: typeof users.$inferInsert) =>
	db.transaction(async (tx) => {
		const [user] = await tx.insert(users).values(values).onConflictDoNothing().returning(shown);
		if (user) await recordAudit('user_added', { email: user.email, role: user.role }, tx);
		return user;
	});

/** Changes user `id` and records each changed role or state; nothing when nothing changed */
export async function updateUserRecorded(tx: Tx, id: string, change: { role?: Role; active?: boolean }) {
	const [before] = await tx.select({ role: users.role, active: users.active }).from(users).where(eq(users.id, id));
	const [user] = await tx.update(users).set({ ...change, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown);
	if (!user) return user;
	if (before.role !== user.role) await recordAudit('user_role_changed', { email: user.email, from: before.role, to: user.role }, tx);
	if (before.active !== user.active) await recordAudit(user.active ? 'user_reactivated' : 'user_deactivated', { email: user.email, role: user.role }, tx);
	return user;
}

/** Fachprüfung 1529-1 V-1: a user Dwello enters at the person's first sign-in, its entry naming that person, who acts;
 * the user's role and state (a row another request entered meanwhile stays as it is) */
export async function enterAtSignIn(email: string, role: Role) {
	const [entered] = await db.insert(users).values({ email, role }).onConflictDoNothing().returning({ id: users.id });
	if (entered) await recordAudit('user_added_sign_in', { email, role });
	const [user] = await db.select({ role: users.role, active: users.active }).from(users).where(eq(users.email, email));
	return user;
}
