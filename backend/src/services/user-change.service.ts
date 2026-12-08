/**
 * #1527: the role and the state of a user; Dwello always keeps one active Administrator
 */

import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { recordAudit } from './audit-log.service';
import { CodedError } from './coded-error';
import { shown } from './user.service';

/** Role or state of a user; never the last active Administrator's (refused with LAST_ADMINISTRATOR) */
export const changeUser = (id: string, change: { role?: Role; active?: boolean }) =>
	db.transaction(async (tx) => {
		// one change at a time, so two Administrators cannot each give up the role in parallel
		await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('dwello.users'))`);
		const admins = await tx.select({ id: users.id }).from(users).where(and(eq(users.role, 'administrator'), eq(users.active, true)));
		if (leavesNoAdministrator(admins.map((admin) => admin.id), id, change))
			throw new CodedError('LAST_ADMINISTRATOR', 'Dwello needs at least one active Administrator');
		const [before] = await tx.select({ role: users.role, active: users.active }).from(users).where(eq(users.id, id));
		const [user] = await tx.update(users).set({ ...change, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown);
		if (user) await recordChanges(before, user, tx);
		return user;
	});

/** Whether changing user `id` would leave Dwello without an active Administrator (`activeAdministrators`: their ids) */
export const leavesNoAdministrator = (activeAdministrators: string[], id: string, change: { role?: Role; active?: boolean }) =>
	activeAdministrators.length === 1 && activeAdministrators[0] === id && ((change.role ?? 'administrator') !== 'administrator' || change.active === false);

/** #1529: the Protokoll entries of a change, one per changed role or state; none when nothing changed */
async function recordChanges(before: { role: Role; active: boolean }, after: { email: string; role: Role; active: boolean }, tx: Parameters<typeof recordAudit>[2]) {
	if (before.role !== after.role) await recordAudit('user_role_changed', { email: after.email, from: before.role, to: after.role }, tx);
	if (before.active !== after.active) await recordAudit(after.active ? 'user_reactivated' : 'user_deactivated', { email: after.email }, tx);
}
