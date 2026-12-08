/**
 * #1527: the row of an address the operator lets in, entered at its first request; #1529 (Fachprüfung 1529-1 V-1): with
 * its own Protokoll entry, which names that person
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { recordAudit } from '../services/audit-log.service';

/** The user's role and state; a row another request entered meanwhile stays as it is */
export async function enterAtSignIn(email: string, role: Role) {
	const [entered] = await db.insert(users).values({ email, role }).onConflictDoNothing().returning({ id: users.id });
	if (entered) await recordAudit('user_added_sign_in', { email, role });
	const [user] = await db.select({ role: users.role, active: users.active }).from(users).where(eq(users.email, email));
	return user;
}
