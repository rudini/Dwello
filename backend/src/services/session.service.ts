import { eq, lt } from 'drizzle-orm';
import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { db } from '../db/connection';

/** #1701: a session ended with «Abmelden» (migration 0057_ended_sessions.sql); only this module reads or writes it */
const endedSessions = pgTable('ended_sessions', {
	sid: uuid('sid').primaryKey(),
	endedAt: timestamp('ended_at', { withTimezone: true }).defaultNow().notNull(),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

/** «Abmelden» ends this session on the server: its identifier is refused from then on, also a copy of it, and its
 * renewal. `lifetime`: the session's, in seconds; no session renewed before the sign-out lasts longer, so the row goes
 * then (fach review 1701 R-3, Art. 6 Abs. 4 DSG) */
export async function endSession(sid: string, lifetime: number) {
	const now = Date.now();
	await db.delete(endedSessions).where(lt(endedSessions.expiresAt, new Date(now)));
	await db.insert(endedSessions).values({ sid, expiresAt: new Date(now + lifetime * 1000) }).onConflictDoNothing();
}

export async function sessionEnded(sid: string): Promise<boolean> {
	return (await db.select({ sid: endedSessions.sid }).from(endedSessions).where(eq(endedSessions.sid, sid))).length > 0;
}
