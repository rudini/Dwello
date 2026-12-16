/**
 * #1527: the row of an address the operator lets in, entered at its first request; #1529 (Fachprüfung 1529-1 V-1): with
 * its own Protokoll entry, which names that person
 */

import { eq, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { users, type Role } from '../db/schema';
import { recordAudit } from '../services/audit-log.service';

/** The user's role and state; a row another request entered meanwhile stays as it is. A Konto mit Passwort gets its row
 * only while the account exists: a request that began before its removal finds neither (none). Another sign-in gets one
 * only as the demo's Verwalter, or as the first Administrator of an installation that has no active one (security audit,
 * decided 16.12.2026): otherwise an Administrator adds it under «Benutzer» first (none) */
export async function enterAtSignIn(email: string, role: Role, provider: string) {
	// the users' lock (as user-change.service.ts): of first sign-ins at the same time only one finds no Administrator
	const { rows: [entered] } = await db.transaction(async (tx) => {
		await tx.execute(sql`select pg_advisory_xact_lock(hashtext('dwello.users'))`);
		return tx.execute(
			sql`insert into users (email, role) select ${email}, ${role}
				where case when ${provider} = 'local' then exists (select 1 from local_accounts where email = ${email})
					else ${role} <> 'administrator' or not exists (select 1 from users where role = 'administrator' and active) end
				on conflict do nothing returning id`
		);
	});
	if (entered) await recordAudit('user_added_sign_in', { email, role });
	const [user] = await db.select({ role: users.role, active: users.active }).from(users).where(eq(users.email, email));
	return user;
}
