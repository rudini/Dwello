/**
 * #1527: the role and the state of a user, and removing a deactivated one (#1533); Dwello always keeps one active
 * Administrator
 */

import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { localAccounts, users, type Role } from '../db/schema';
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
		const [user] = await tx.update(users).set({ ...change, updatedAt: new Date() }).where(eq(users.id, id)).returning(shown);
		return user;
	});

/** Whether changing user `id` would leave Dwello without an active Administrator (`activeAdministrators`: their ids) */
export const leavesNoAdministrator = (activeAdministrators: string[], id: string, change: { role?: Role; active?: boolean }) =>
	activeAdministrators.length === 1 && activeAdministrators[0] === id && (change.role === 'manager' || change.active === false);

const normal = (email: string) => email.trim().toLowerCase();

// security review 1527: an address the operator lists in ALLOWED_EMAILS signs in again and gets a new row as
// Administrator (middleware/roles.ts); it stays as a deactivated user until the operator takes it off the list
const listedByOperator = (email: string) =>
	(process.env.ALLOWED_EMAILS ?? '').split(',').map(normal).includes(email);

/** A deactivated user, with his Konto mit Passwort (#1533); an active one is deactivated first (USER_ACTIVE) */
export const removeUser = (id: string) =>
	db.transaction(async (tx) => {
		const [user] = await tx.select({ email: users.email, active: users.active }).from(users).where(eq(users.id, id));
		if (!user) return false;
		if (user.active) throw new CodedError('USER_ACTIVE', 'Only a deactivated user can be removed');
		if (listedByOperator(user.email)) throw new CodedError('USER_LISTED', 'The operator lists this address in ALLOWED_EMAILS');
		await tx.delete(localAccounts).where(eq(localAccounts.email, user.email));
		await tx.delete(users).where(eq(users.id, id));
		return true;
	});
