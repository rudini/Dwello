/**
 * #1533: removing a deactivated user, with his Konto mit Passwort
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { localAccounts, users } from '../db/schema';
import { recordAudit } from './audit-log.service';
import { CodedError } from './coded-error';

const normal = (email: string) => email.trim().toLowerCase();

// security review 1527: an address the operator lists in ALLOWED_EMAILS signs in again and gets a new row as
// Administrator (middleware/roles.ts); it stays as a deactivated user until the operator takes it off the list
const listedByOperator = (email: string) =>
	(process.env.ALLOWED_EMAILS ?? '').split(',').map(normal).includes(email);

/** A deactivated user, with his Konto mit Passwort (#1533); an active one is deactivated first (USER_ACTIVE) */
export const removeUser = (id: string) =>
	db.transaction(async (tx) => {
		const [user] = await tx.select({ email: users.email, role: users.role, active: users.active }).from(users).where(eq(users.id, id));
		if (!user) return false;
		if (user.active) throw new CodedError('USER_ACTIVE', 'Only a deactivated user can be removed');
		if (listedByOperator(user.email)) throw new CodedError('USER_LISTED', 'The operator lists this address in ALLOWED_EMAILS');
		await tx.delete(localAccounts).where(eq(localAccounts.email, user.email));
		await tx.delete(users).where(eq(users.id, id));
		await recordAudit('user_removed', { email: user.email, role: user.role }, tx); // #1529
		return true;
	});
