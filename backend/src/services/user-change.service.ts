/**
 * #1527: the role and the state of a user; Dwello always keeps one active Administrator
 */

import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { CodedError } from './coded-error';
import { updateUserRecorded } from './user-audit';
import { shown } from './user.service';

/** Role or state of a user; never the last active Administrator's (refused with LAST_ADMINISTRATOR) */
export const changeUser = (id: string, change: { role?: Role; active?: boolean }) =>
	db.transaction(async (tx) => {
		// one change at a time, so two Administrators cannot each give up the role in parallel
		await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('dwello.users'))`);
		const admins = await tx.select({ id: users.id }).from(users).where(and(eq(users.role, 'administrator'), eq(users.active, true)));
		if (leavesNoAdministrator(admins.map((admin) => admin.id), id, change))
			throw new CodedError('LAST_ADMINISTRATOR', 'Dwello needs at least one active Administrator');
		// #1529: the Protokoll names each change
		return updateUserRecorded(tx, id, async () => (await tx.update(users).set({ ...change, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown))[0]);
	});

/** Whether changing user `id` would leave Dwello without an active Administrator (`activeAdministrators`: their ids) */
export const leavesNoAdministrator = (activeAdministrators: string[], id: string, change: { role?: Role; active?: boolean }) =>
	activeAdministrators.length === 1 && activeAdministrators[0] === id && ((change.role ?? 'administrator') !== 'administrator' || change.active === false);

