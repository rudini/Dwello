/**
 * Which credits of a bank statement Dwello proposes as payments (#1516, fach-review 1516-1 R1 to R7): by the QR
 * reference of a statement, else by the exact open amount and the tenant's name in the payer (#1517, fach-review
 * 1517-1); only certain ones, each at most up to the open amount. Every other credit in CHF is not assigned, with its
 * reason and the statements it can be recorded on by hand; debits and other currencies are not counted at all
 */

import type { ReasonCode } from '../api/payment-import';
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
	firstName: string;
	lastName: string;
}

type Paid = Statement['payments'][number];
const open = (statement: Statement) => ['sent', 'overdue'].includes(statement.status) && Number(statement.balance) > 0;
// a payment on that day with that amount: the same one, taken over from another file or recorded by hand (V-2, V-10)
const sameDay = (payments: Paid[], booking: Booking) =>
	payments.find((payment) => payment.date === booking.bookingDate && Number(payment.amount) === Number(booking.amount));
// taken over from a bank statement before: its bank reference, or one of another file with that day and amount
const takenOver = (statement: Statement, booking: Booking) =>
	statement.payments.some((payment) => payment.bankRef === booking.id) || !!sameDay(statement.payments, booking)?.bankRef;

// Why a credit cannot be a payment of this statement, the first that applies; none when it can (R2, V-1, V-4, V-9, C-1;
// 1517-1 V-3)
type Check = (statement: Statement, booking: Booking, rest: number, today: string, chosen: Paid[]) => boolean;
const refusals: [ReasonCode, Check][] = [
	['paid', (statement) => ['paid', 'settled'].includes(statement.status)],
	['replaced', (statement) => statement.status === 'replaced'],
	['not_open', (statement) => !open(statement)],
	['none', (_, booking) => !(Number(booking.amount) > 0)],
	['before_period_end', (statement, booking) => booking.bookingDate < statement.periodEnd],
	['future', (_, booking, _rest, today) => booking.bookingDate > today],
	['recorded', (statement, booking) => !!sameDay(statement.payments, booking)],
	['twice_in_file', (_, booking, _rest, _today, chosen) => !!sameDay(chosen, booking)],
	['above_rest', (_, booking, rest) => Number(booking.amount) > rest]
];
const refusal = (...args: Parameters<Check>) => refusals.find(([, applies]) => applies(...args))?.[0] ?? null;

// Words of a name, compared without case and accents; ä, ae and a alike, also on both sides of «Zoë» (fach-review 1517-1 V-2)
const words = (name: string) =>
	name
		.toLowerCase()
		.replace(/ß/g, 'ss')
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/([aou])e/g, '$1')
		.split(/[\s,./-]+/)
		.filter(Boolean);
// every word of the last name and the first word of the first name among the payer's words
function namesTenant(payer: string | null, statement: Statement) {
	if (!payer) return false;
	const paid = new Set(words(payer));
	return [...words(statement.lastName), words(statement.firstName)[0]].every((word) => !word || paid.has(word));
}

export function matchBookings<S extends Statement>(bookings: Booking[], statements: S[], today: string, ignored: (booking: Booking) => boolean = () => false) {
	const byReference = new Map(statements.map((statement) => [statementQRReference(statement.id), statement]));
	const rests = new Map(statements.map((s) => [s.id, roundToRappen(Number(s.balance) - Number(s.paidAmount))]));
	const proposals: { booking: Booking; statement: S; rest: string; early: boolean; byName: boolean }[] = [];
	const imported: { booking: Booking; statement: S }[] = [];
	const notAssigned: { booking: Booking; reason: { code: ReasonCode; statement?: S; rest?: string; excess?: string } }[] = [];
	const chosen = new Map<string, Paid[]>();
	const chosenOf = (statement: S) => chosen.get(statement.id) ?? [];
	let ignoredCount = 0;
	const credits = bookings.filter((booking) => booking.credit && booking.currency === 'CHF');
	const propose = (booking: Booking, statement: S, byName: boolean) => {
		const rest = roundToRappen(rests.get(statement.id)! - Number(booking.amount));
		rests.set(statement.id, rest);
		chosen.set(statement.id, [...chosenOf(statement), { date: booking.bookingDate, amount: booking.amount }]);
		proposals.push({ booking, statement, rest: rest.toFixed(2), early: booking.bookingDate < statement.statementDate!, byName });
	};
	const reasonOn = (booking: Booking, statement: S, code: ReasonCode) => {
		const rest = rests.get(statement.id)!;
		const excess = code === 'above_rest' ? { excess: roundToRappen(Number(booking.amount) - rest).toFixed(2) } : {};
		notAssigned.push({ booking, reason: { code, statement, rest: rest.toFixed(2), ...excess } });
	};
	// by the exact open amount and the tenant's name, when exactly one open statement fits (1517 R1 to R3)
	function byName(booking: Booking, unknownReference: boolean) {
		const named = statements.filter((statement) => open(statement) && namesTenant(booking.payer, statement));
		const done = named.find((statement) => takenOver(statement, booking));
		if (done) return imported.push({ booking, statement: done });
		const check = (statement: S) => refusal(statement, booking, rests.get(statement.id)!, today, chosenOf(statement));
		const exact = named.filter((statement) => !check(statement) && Number(booking.amount) === rests.get(statement.id));
		if (exact.length === 1) return propose(booking, exact[0], true);
		if (exact.length > 1) return notAssigned.push({ booking, reason: { code: 'several' } });
		if (named.length !== 1) return notAssigned.push({ booking, reason: { code: unknownReference ? 'unknown_reference' : 'none' } });
		const code = check(named[0]);
		reasonOn(booking, named[0], !code || code === 'above_rest' ? 'other_amount' : code);
	}
	// one payment in two files of an upload (a camt.053 and a camt.054) counts once; several credits of one statement
	// are taken off its open amount by booking date (R3), a stable sort keeps the file's order
	const once = [...new Map(credits.map((booking, index) => [booking.id ?? index, booking])).values()];
	for (const booking of once.sort((a, b) => a.bookingDate.localeCompare(b.bookingDate))) {
		const statement = byReference.get(String(booking.reference));
		const earlier = statements.find((s) => s.payments.some((payment) => payment.bankRef && payment.bankRef === booking.id));
		if (booking.batch) notAssigned.push({ booking, reason: { code: 'batch' } });
		else if (ignored(booking)) ignoredCount++;
		else if (earlier) imported.push({ booking, statement: earlier });
		else if (!statement) byName(booking, !!booking.reference);
		else if (takenOver(statement, booking)) imported.push({ booking, statement });
		else {
			const code = refusal(statement, booking, rests.get(statement.id)!, today, chosenOf(statement));
			if (code) reasonOn(booking, statement, code);
			else propose(booking, statement, false);
		}
	}
	const unassigned = notAssigned.map((credit) => ({ ...credit, options: optionsOf(credit, statements, rests, today) }));
	return { proposals, imported, unassigned, ignored: ignoredCount, batch: credits.some((booking) => booking.batch) };
}

// The statements a credit not assigned can be recorded on by hand: each open one it fits on after the proposals, as
// «Zahlungseingang festhalten» allows (payment-entry.ts); an overpayment on its statement only up to the open amount
// (1517-1 V-1)
function optionsOf<S extends Statement>(
	{ booking, reason }: { booking: Booking; reason: { code: ReasonCode; statement?: S } },
	statements: S[],
	rests: Map<string, number>,
	today: string
) {
	const rest = (statement: S) => rests.get(statement.id)!;
	const fits = (statement: S) =>
		open(statement) &&
		Number(booking.amount) > 0 &&
		Number(booking.amount) <= rest(statement) &&
		booking.bookingDate >= statement.periodEnd &&
		booking.bookingDate <= today &&
		!sameDay(statement.payments, booking);
	const over = reason.statement && ['above_rest', 'other_amount'].includes(reason.code) && Number(booking.amount) > rest(reason.statement);
	const options = booking.batch ? [] : statements.filter(fits).map((statement) => ({ kind: 'statement' as const, statement, rest: rest(statement).toFixed(2) }));
	return over ? [{ kind: 'rest' as const, statement: reason.statement!, rest: rest(reason.statement!).toFixed(2) }, ...options] : options;
}
