/**
 * Tables of the session (#1705: table declarations may stand in their own file per domain next to schema.ts; kept in
 * sync with `migrations/` like it)
 */
import { eq } from 'drizzle-orm';
import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { db } from './connection';

/** #1701: a session ended with «Abmelden» (migration 0057_ended_sessions.sql); session.service.ts reads and writes it */
export const endedSessions = pgTable('ended_sessions', {
	sid: uuid('sid').primaryKey(),
	endedAt: timestamp('ended_at', { withTimezone: true }).defaultNow().notNull(),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

/** Whether «Abmelden» ended this session (middleware/auth.ts refuses it) */
export async function sessionEnded(sid: string): Promise<boolean> {
	return (await db.select({ sid: endedSessions.sid }).from(endedSessions).where(eq(endedSessions.sid, sid))).length > 0;
}
