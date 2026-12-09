/**
 * What the Liegenschaftsverwalter can do with a credit Dwello did not assign (#1517, fach-review 1517-1): record it on
 * an open statement it fits on, as «Zahlungseingang festhalten» allows (payment-entry.ts), only the open amount of an
 * overpayment on the statement it points to (V-1), or ignore it; and what his choices record
 */

import type { Booking } from './camt';
import { CodedError } from './coded-error';
import { refusal, type MatchedStatement, type Reason } from './payment-match';
import { formatCHF, roundToRappen } from './pdf-format';

type Credit<S> = { booking: Booking; reason: Reason<S> };
// `value`: what the choice sends; `amount`: what it records
export type Option<S> = {
	value: string;
	kind: 'statement' | 'rest';
	statement: S;
	rest: string;
	amount: string;
};

// each open statement the credit fits on after the proposals (`rests`), an overpayment's own statement first
export function optionsOf<S extends MatchedStatement>(
	{ booking, reason }: Credit<S>,
	statements: S[],
	rests: Map<string, number>,
	today: string
): Option<S>[] {
	const options = statements
		.filter((statement) => !refusal(statement, booking, rests.get(statement.id)!, today, []))
		.map((statement) => ({
			value: statement.id,
			kind: 'statement' as const,
			statement,
			rest: rests.get(statement.id)!.toFixed(2),
			amount: booking.amount
		}));
	// an overpayment on a statement still open after the proposals
	const rest = Number(reason.rest);
	const over = ['above_rest', 'other_amount'].includes(reason.code) && 0 < rest && rest < Number(booking.amount);
	if (!over) return booking.batch ? [] : options;
	const { statement, rest: open } = reason as Required<Reason<S>>;
	return [{ value: `rest:${statement.id}`, kind: 'rest', statement, rest: open, amount: open }, ...options];
}

// a statement's amount in a map, rounded to the Rappen
const add = (amounts: Map<string, number>, id: string, amount: number) => amounts.set(id, roundToRappen((amounts.get(id) ?? 0) + amount));

// `choices`: per credit, by its bank reference, an option's value or «ignore»; one not offered counts as «Später
// entscheiden». Several credits on one statement together at most its open amount (V-4)
export function choose<S extends { id: string; statementNumber: string }>(
	credits: { booking: Booking; options: Option<S>[] }[],
	choices: Record<string, string>,
	back = new Map<string, number>()
) {
	const choiceOf = (booking: Booking) => choices[booking.id!];
	const ignored = credits.map(({ booking }) => booking).filter((booking) => choiceOf(booking) === 'ignore');
	const assigned = credits.flatMap(({ booking, options }) =>
		options.filter((option) => option.value === choiceOf(booking)).map((option) => ({ booking, ...option }))
	);
	const sums = new Map<string, number>();
	for (const { statement, amount } of assigned) add(sums, statement.id, Number(amount));
	const open = ({ statement, rest }: { statement: { id: string }; rest: string }) => roundToRappen(Number(rest) + (back.get(statement.id) ?? 0));
	const tooMuch = assigned.find((option) => sums.get(option.statement.id)! > open(option));
	if (!tooMuch) return { assigned, ignored };
	const { statementNumber: number } = tooMuch.statement;
	const rest = `CHF ${formatCHF(open(tooMuch))}`;
	throw new CodedError('BANK_STATEMENT_ASSIGN_TOO_MUCH', 'Credits above the open amount', { number, rest });
}

// whether a statement a payment was recorded on still owes something: the rest after the proposals, less what was
// assigned by hand (code review 1517-1 C-2)
export function stillOpen(
	assigned: { statement: { id: string }; amount: string }[],
	rests: Map<string, number>,
	proposed: { statement: { id: string } }[],
	back = new Map<string, number>()
) {
	const left = new Map(rests);
	for (const [id, amount] of back) add(left, id, amount);
	for (const { statement, amount } of assigned) add(left, statement.id, -Number(amount));
	return [...proposed, ...assigned].some(({ statement }) => left.get(statement.id)! > 0);
}

// #1590: a proposal whose choice is «later» is not recorded; `back`: what those would have paid per statement, open again
// (the rests after the proposals count every proposal as taken)
export function takenProposals<P extends { booking: Booking; statement: { id: string } }>(proposals: P[], choices: Record<string, string>) {
	const taken = proposals.filter(({ booking }) => choices[booking.id!] !== 'later');
	const back = new Map<string, number>();
	for (const { booking, statement } of proposals.filter((proposal) => !taken.includes(proposal))) add(back, statement.id, Number(booking.amount));
	return { taken, back };
}
