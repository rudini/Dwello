/**
 * #1529: the Protokoll entries of the user management: adding, changing the role, deactivating, reactivating; each
 * with the user's e-mail address and role, in the transaction of the change
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { recordAudit } from './audit-log.service';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Shown = { email: string; role: Role; active: boolean };

/** Inserts the user (none when the address is taken) and records it as added by the signed-in Administrator */
export const insertUserRecorded = <T extends Shown>(insert: (tx: Tx) => Promise<T | undefined>) =>
	db.transaction(async (tx) => {
		const user = await insert(tx);
		if (user) await recordAudit('user_added', { email: user.email, role: user.role }, tx);
		return user;
	});

/** Applies `update` to user `id` and records each changed role or state; nothing when nothing changed */
export async function updateUserRecorded<T extends Shown>(tx: Tx, id: string, update: () => Promise<T | undefined>) {
	const [before] = await tx.select({ role: users.role, active: users.active }).from(users).where(eq(users.id, id));
	const user = await update();
	if (!user) return user;
	if (before.role !== user.role) await recordAudit('user_role_changed', { email: user.email, from: before.role, to: user.role }, tx);
	if (before.active !== user.active) await recordAudit(user.active ? 'user_reactivated' : 'user_deactivated', { email: user.email, role: user.role }, tx);
	return user;
}
