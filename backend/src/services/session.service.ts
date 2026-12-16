import { lt } from 'drizzle-orm';
import { db } from '../db/connection';
import { endedSessions } from '../db/sessions';

/** «Abmelden» ends this session on the server: its identifier is refused from then on, also a copy of it, and its
 * renewal. `lifetime`: the session's, in seconds; no session renewed before the sign-out lasts longer, so the row goes
 * then (fach review 1701 R-3, Art. 6 Abs. 4 DSG) */
export async function endSession(sid: string, lifetime: number) {
	const now = Date.now();
	await db.delete(endedSessions).where(lt(endedSessions.expiresAt, new Date(now)));
	await db.insert(endedSessions).values({ sid, expiresAt: new Date(now + lifetime * 1000) }).onConflictDoNothing();
}
