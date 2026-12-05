/**
 * Which credits of a bank statement Dwello proposes as payments, by the QR reference of a statement (#1516, fach-review
 * 1516-1 R1 to R7): only certain ones, each at most up to the open amount; every other credit in CHF is counted as
 * not assigned, debits and other currencies not at all
 */

import type { Booking } from './camt';
import { roundToRappen } from './pdf-format';
import { statementQRReference } from './qr-bill.service';

interface Statement {
	id: string;
	status: string;
	balance: string;
	paidAmount: string | null;
	payments: { date: string; amount: string; bankRef?: string }[];
	periodEnd: string;
	statementDate: string | null;
}

const open = (statement: Statement) => ['sent', 'overdue'].includes(statement.status) && Number(statement.balance) > 0;
const inTime = (statement: Statement, day: string, today: string) => day >= statement.periodEnd && day <= today;
type Paid = Statement['payments'][number];
// a payment on that day with that amount: the same one, taken over from another file or recorded by hand (V-2, V-10)
const sameDay = (payments: Paid[], booking: Booking) =>
	payments.find((payment) => payment.date === booking.bookingDate && Number(payment.amount) === Number(booking.amount));
// taken over from a bank statement before: its bank reference, or one of another file with that day and amount
const takenOver = (statement: Statement, booking: Booking) =>
	statement.payments.some((payment) => payment.bankRef === booking.id) || !!sameDay(statement.payments, booking)?.bankRef;

// a certain payment: an open Nachzahlung, booked in time, above 0.00 and at most the rest, neither recorded nor
// proposed from another file of the upload yet (R2, V-1, V-4, V-9, C-1)
const certain = (statement: Statement, booking: Booking, rest: number, today: string, chosen: Paid[]) =>
	[
		open(statement),
		Number(booking.amount) > 0,
		Number(booking.amount) <= rest,
		inTime(statement, booking.bookingDate, today),
		!sameDay([...statement.payments, ...chosen], booking)
	].every(Boolean);

export function matchBookings<S extends Statement>(bookings: Booking[], statements: S[], today: string) {
	const byReference = new Map(statements.map((statement) => [statementQRReference(statement.id), statement]));
	const rests = new Map(statements.map((s) => [s.id, roundToRappen(Number(s.balance) - Number(s.paidAmount))]));
	const proposals: { booking: Booking; statement: S; rest: string; early: boolean }[] = [];
	const imported: { booking: Booking; statement: S }[] = [];
	const chosen = new Map<string, Paid[]>();
	let unassigned = 0;
	const credits = bookings.filter((booking) => booking.credit && booking.currency === 'CHF');
	// one payment in two files of an upload (a camt.053 and a camt.054) counts once; several credits of one statement
	// are taken off its open amount by booking date (R3), a stable sort keeps the file's order
	const once = [...new Map(credits.map((booking, index) => [booking.id ?? index, booking])).values()];
	for (const booking of once.sort((a, b) => a.bookingDate.localeCompare(b.bookingDate))) {
		const statement = booking.batch ? undefined : byReference.get(String(booking.reference));
		const rest = rests.get(String(statement?.id))!;
		if (statement && takenOver(statement, booking)) imported.push({ booking, statement });
		else if (!statement || !certain(statement, booking, rest, today, chosen.get(statement.id) ?? [])) unassigned++;
		else {
			rests.set(statement.id, roundToRappen(rest - Number(booking.amount)));
			chosen.set(statement.id, [...(chosen.get(statement.id) ?? []), { date: booking.bookingDate, amount: booking.amount }]);
			const early = booking.bookingDate < statement.statementDate!;
			proposals.push({ booking, statement, rest: rests.get(statement.id)!.toFixed(2), early });
		}
	}
	return { proposals, imported, unassigned, batch: credits.some((booking) => booking.batch) };
}
