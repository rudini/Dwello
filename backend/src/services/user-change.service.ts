/**
 * #1527: the role and the state of a user; Dwello always keeps one active Administrator
 */

import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { revokeKeysOf } from './access-key.service';
import { CodedError } from './coded-error';
import { noInvitation } from './invitation.service';
import { updateUserRecorded } from './user-audit';

/** Role or state of a user; never the last active Administrator's (refused with LAST_ADMINISTRATOR) */
export const changeUser = (id: string, change: { role?: Role; active?: boolean }) =>
	db.transaction(async (tx) => {
		// one change at a time, so two Administrators cannot each give up the role in parallel
		await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('dwello.users'))`);
		const admins = await tx.select({ id: users.id }).from(users).where(and(eq(users.role, 'administrator'), eq(users.active, true)));
		if (leavesNoAdministrator(admins.map((admin) => admin.id), id, change))
			throw new CodedError('LAST_ADMINISTRATOR', 'Dwello needs at least one active Administrator');
		const user = await updateUserRecorded(tx, id, change); // #1529: with its Protokoll entries
		await endGrantsOf(id, tx);
		return user;
	});

/** #1685: the Einladungslinks and Zugangsschlüssel of user `id` end once they are no active Administrator */
async function endGrantsOf(id: string, tx: Parameters<typeof revokeKeysOf>[1]) {
	const formerAdministrator = sql`(select email from users where id = ${id} and not (active and role = 'administrator'))`;
	await tx.update(users).set(noInvitation).where(eq(users.invitedBy, formerAdministrator));
	await revokeKeysOf(formerAdministrator, tx);
}

/** Whether changing user `id` would leave Dwello without an active Administrator (`activeAdministrators`: their ids) */
export const leavesNoAdministrator = (activeAdministrators: string[], id: string, change: { role?: Role; active?: boolean }) =>
	activeAdministrators.length === 1 && activeAdministrators[0] === id && ((change.role ?? 'administrator') !== 'administrator' || change.active === false);

