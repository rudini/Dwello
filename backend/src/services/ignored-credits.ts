/**
 * The credits of a bank statement the Liegenschaftsverwalter ignored (#1517): stored with the bank's reference, booking
 * day and amount only, so the next upload does not list them again (fach-review 1517-1 R-1, R-2)
 */

import { createHmac } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { db } from '../db/connection';
import { ignoredBankCredits } from '../db/schema';
import { JWT_SECRET } from '../middleware/auth';
import type { Booking } from './camt';

// A credit without the bank's reference is found again by a key of the server: the same file gives the same key, the
// stored key does not give away the payer's name
export const withKey = (booking: Booking) => ({
	...booking,
	id:
		booking.id ??
		`h:${createHmac('sha256', `bank-credit:${JWT_SECRET}`).update([booking.bookingDate, booking.amount, booking.payer, booking.text].join('\n')).digest('hex')}`
});

// the bank references of these credits that were ignored before
export async function ignoredBefore(bookings: Booking[]) {
	const refs = bookings.map((booking) => booking.id!);
	const rows = refs.length ? await db.select({ bankRef: ignoredBankCredits.bankRef }).from(ignoredBankCredits).where(inArray(ignoredBankCredits.bankRef, refs)) : [];
	return new Set(rows.map((row) => row.bankRef));
}

export async function ignore(bookings: Booking[]) {
	if (!bookings.length) return;
	const rows = bookings.map((booking) => ({ bankRef: booking.id!, bookingDate: booking.bookingDate, amount: booking.amount }));
	await db.insert(ignoredBankCredits).values(rows).onConflictDoNothing();
}
