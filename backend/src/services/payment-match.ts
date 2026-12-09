/**
 * Which credits of a bank statement Dwello proposes as payments (#1516, fach-review 1516-1 R1 to R7): by the QR
 * reference of a statement, else by the exact open amount and the tenant's name in the payer (#1517, fach-review
 * 1517-1); only certain ones, each at most up to the open amount. Every other credit in CHF is not assigned, with its
 * reason (what can be done with it: payment-choice.ts); debits and other currencies are not counted at all
 */

import type { ReasonCode } from '../api/payment-import';
import type { Booking } from './camt';
import { roundToRappen } from './pdf-format';
import { statementQRReference } from './qr-bill.service';

export interface MatchedStatement {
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

type Paid = MatchedStatement['payments'][number];
const open = (statement: MatchedStatement) => ['sent', 'overdue'].includes(statement.status) && Number(statement.balance) > 0;
// a payment on that day with that amount: the same one, taken over from another file or recorded by hand (V-2, V-10)
const sameDay = (payments: Paid[], booking: Booking) =>
	payments.find((payment) => payment.date === booking.bookingDate && Number(payment.amount) === Number(booking.amount));
// taken over from another file of a bank statement before: that day and amount (one with its bank reference: `place`)
const takenOver = (statement: MatchedStatement, booking: Booking) => !!sameDay(statement.payments, booking)?.bankRef;

// Why a credit cannot be a payment of this statement, the first that applies; none when it can (R2, V-1, V-4, V-9, C-1;
// 1517-1 V-3)
type Check = (statement: MatchedStatement, booking: Booking, rest: number, today: string, chosen: Paid[]) => boolean;
const refusals: [ReasonCode, Check][] = [
	['paid', (statement) => ['paid', 'settled'].includes(statement.status)],
	['replaced', (statement) => statement.status === 'replaced'],
	['not_open', (statement) => !open(statement)],
	['none', (_, booking) => !(Number(booking.amount) > 0)],
	['before_period_end', (statement, booking) => booking.bookingDate < statement.periodEnd],
	['future', (_, booking, _rest, today) => booking.bookingDate > today],
	['recorded', (statement, booking) => !!sameDay(statement.payments, booking)],
	['twice_in_file', (_, booking, _rest, _today, chosen) => !!sameDay(chosen, booking)],
	['paid_in_file', (_statement, _booking, rest) => rest <= 0],
	['above_rest', (_, booking, rest) => Number(booking.amount) > rest]
];
export const refusal = (...args: Parameters<Check>) => refusals.find(([, applies]) => applies(...args))?.[0];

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
function namesTenant(payer: string | null, statement: MatchedStatement) {
	if (!payer) return false;
	const paid = new Set(words(payer));
	return [...words(statement.lastName), words(statement.firstName)[0]].every((word) => !word || paid.has(word));
}

export type Reason<S> = { code: ReasonCode; statement?: S; rest?: string; excess?: string };
// what one matching of an upload has found so far, and each statement's rest after its proposals
interface Run<S extends MatchedStatement> {
	statements: S[];
	today: string;
	rests: Map<string, number>;
	chosen: Map<string, Paid[]>;
	proposals: { booking: Booking; statement: S; rest: string; early: boolean; byName: boolean }[];
	imported: { booking: Booking; statement: S }[];
	notAssigned: { booking: Booking; reason: Reason<S> }[];
}

const check = <S extends MatchedStatement>({ rests, today, chosen }: Run<S>, booking: Booking, statement: S) =>
	refusal(statement, booking, rests.get(statement.id)!, today, chosen.get(statement.id)!);

function propose<S extends MatchedStatement>(run: Run<S>, booking: Booking, statement: S, byName: boolean) {
	const rest = roundToRappen(run.rests.get(statement.id)! - Number(booking.amount));
	run.rests.set(statement.id, rest);
	run.chosen.get(statement.id)!.push({ date: booking.bookingDate, amount: booking.amount });
	run.proposals.push({ booking, statement, rest: rest.toFixed(2), early: booking.bookingDate < statement.statementDate!, byName });
}

// not assigned, with the statement it points to; its rest is named once all proposals are known (`settled`)
function notOn<S extends MatchedStatement>(run: Run<S>, booking: Booking, statement: S, code: ReasonCode) {
	run.notAssigned.push({ booking, reason: { code, statement } });
}

// what stays open of the statement after all proposals of the file, also those booked later (Gemini review of #1592):
// an overpayment with how much too much (1517-2 V-11), on a statement they pay in full as paid in the file (V-12)
const paidBy: Partial<Record<ReasonCode, ReasonCode>> = { above_rest: 'paid_in_file', other_amount: 'paid_in_file_by_name' };
function settled<S extends MatchedStatement>(run: Run<S>, { booking, reason }: Run<S>['notAssigned'][number]) {
	if (!reason.statement) return { booking, reason };
	const rest = run.rests.get(reason.statement.id)!;
	const code = (rest <= 0 && paidBy[reason.code]) || reason.code;
	const over = ['above_rest', 'other_amount'].includes(code) && Number(booking.amount) > rest;
	const excess = roundToRappen(Number(booking.amount) - rest).toFixed(2);
	return { booking, reason: { ...reason, code, rest: rest.toFixed(2), ...(over && { excess }) } };
}

// by the QR reference of a statement (#1516)
function byReference<S extends MatchedStatement>(run: Run<S>, booking: Booking, statement: S) {
	if (takenOver(statement, booking)) return run.imported.push({ booking, statement });
	const code = check(run, booking, statement);
	return code ? notOn(run, booking, statement, code) : propose(run, booking, statement, false);
}

// by name, more than the open amount may be the rent, as may a credit on a statement paid in the file (1517-3 V-15)
const byNameCodes: Partial<Record<ReasonCode, ReasonCode>> = { above_rest: 'other_amount', paid_in_file: 'paid_in_file_by_name' };

// by the exact open amount and the tenant's name, when exactly one open statement fits (1517 R1 to R3)
function byName<S extends MatchedStatement>(run: Run<S>, booking: Booking) {
	const named = run.statements.filter((statement) => open(statement) && namesTenant(booking.payer, statement));
	const done = named.find((statement) => takenOver(statement, booking));
	if (done) return run.imported.push({ booking, statement: done });
	const exact = named.filter((statement) => !check(run, booking, statement) && Number(booking.amount) === run.rests.get(statement.id));
	if (exact.length === 1) return propose(run, booking, exact[0], true);
	if (exact.length > 1) return run.notAssigned.push({ booking, reason: { code: 'several' } });
	if (named.length !== 1) return run.notAssigned.push({ booking, reason: { code: booking.reference ? 'unknown_reference' : 'none' } });
	const code = check(run, booking, named[0]) ?? 'other_amount';
	notOn(run, booking, named[0], byNameCodes[code] ?? code);
}

function place<S extends MatchedStatement>(run: Run<S>, booking: Booking, statement: S | undefined) {
	const earlier = run.statements.find((s) => s.payments.some((payment) => payment.bankRef === booking.id));
	if (booking.batch) return run.notAssigned.push({ booking, reason: { code: 'batch' } });
	if (earlier) return run.imported.push({ booking, statement: earlier });
	return statement ? byReference(run, booking, statement) : byName(run, booking);
}

const start = <S extends MatchedStatement>(statements: S[], today: string): Run<S> => ({
	statements,
	today,
	rests: new Map(statements.map((s) => [s.id, roundToRappen(Number(s.balance) - Number(s.paidAmount))])),
	chosen: new Map(statements.map((s) => [s.id, []])),
	proposals: [],
	imported: [],
	notAssigned: []
});

export function matchBookings<S extends MatchedStatement>(bookings: Booking[], statements: S[], today: string, ignored: (booking: Booking) => boolean = () => false) {
	const byQR = new Map(statements.map((statement) => [statementQRReference(statement.id), statement]));
	const run = start(statements, today);
	const credits = bookings.filter((booking) => booking.credit && booking.currency === 'CHF');
	// one payment in two files of an upload (a camt.053 and a camt.054) counts once; several credits of one statement
	// are taken off its open amount by booking date (R3), a stable sort keeps the file's order
	const once = [...new Map(credits.map((booking, index) => [booking.id ?? index, booking])).values()];
	const kept = once.filter((booking) => !ignored(booking));
	for (const booking of kept.sort((a, b) => a.bookingDate.localeCompare(b.bookingDate))) place(run, booking, byQR.get(String(booking.reference)));
	const { proposals, imported, rests } = run;
	const unassigned = run.notAssigned.map((credit) => settled(run, credit));
	return { proposals, imported, unassigned, rests, ignored: once.length - kept.length, batch: credits.some((booking) => booking.batch) };
}
