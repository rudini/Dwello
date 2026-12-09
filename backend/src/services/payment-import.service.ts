/**
 * «Bankauszug hochladen» (#1516, #1517): the bank's files are read in memory, never stored nor logged (fach-review
 * 1516-1, privacy); the payments of open statements are proposed, the other credits listed with their reason and what
 * can be done with them. Nothing is recorded until the Liegenschaftsverwalter confirms: each payment as «Zahlungseingang
 * festhalten» records it, with the booking date, and the credits he ignored (ignored-credits.ts)
 */

import { eq } from 'drizzle-orm';
import type { PaymentImportReview } from '../api/payment-import';
import { db } from '../db/connection';
import { tenants, utilityStatements } from '../db/schema';
import { bookingsOf } from './camt';
import { CodedError } from './coded-error';
import { ignore, ignoredBefore, withKeys } from './ignored-credits';
import { choose, optionsOf, stillOpen, takenProposals, type Option } from './payment-choice';
import { matchBookings } from './payment-match';
import { updateStatementStatus } from './statement.service';
import { getStatement } from './statement-query.service';
import { keepNewPdf } from './statement-send.service';

// ponytail: every statement's QR reference is computed; a column with the reference when there are thousands
const statements = () =>
	db
		.select({
			id: utilityStatements.id,
			statementNumber: utilityStatements.statementNumber,
			status: utilityStatements.status,
			balance: utilityStatements.balance,
			paidAmount: utilityStatements.paidAmount,
			payments: utilityStatements.payments,
			periodEnd: utilityStatements.periodEnd,
			statementDate: utilityStatements.statementDate,
			firstName: tenants.firstName,
			lastName: tenants.lastName
		})
		.from(utilityStatements)
		.innerJoin(tenants, eq(tenants.id, utilityStatements.tenantId));

// What the review names of a statement: whose, which one
async function named(id: string) {
	const statement = (await getStatement(id))!;
	return {
		statementId: id,
		statementNumber: statement.statementNumber,
		tenant: `${statement.tenant!.firstName} ${statement.tenant!.lastName}`,
		apartment: statement.apartment?.number ?? null,
		periodStart: statement.periodStart,
		periodEnd: statement.periodEnd,
		statementDate: statement.statementDate
	};
}

type Statement = Awaited<ReturnType<typeof statements>>[number];
type Match = ReturnType<typeof matchBookings<Statement>>;
type Unassigned = Match['unassigned'][number] & { options: Option<Statement>[] };

// the statement a reason or a choice points to, by its number, tenant and period end, from the statements already read
// (Gemini review of #1592: no query per credit and option)
const pointsTo = ({ statementNumber, firstName, lastName, periodEnd }: Statement) => ({
	statementNumber,
	tenant: `${firstName} ${lastName}`,
	periodEnd
});

// a credit not assigned as the review shows it: why, with the statement it points to, and what can be chosen
function shown({ booking, reason: { statement, ...reason }, options }: Unassigned) {
	return {
		key: booking.id!,
		amount: booking.amount,
		bookingDate: booking.bookingDate,
		payer: booking.payer,
		text: booking.text,
		reason: { ...reason, ...(statement && pointsTo(statement)) },
		options: options.map(({ value, kind, statement, rest }) => {
			const { statementNumber, tenant } = pointsTo(statement);
			return { value, kind, statementNumber, tenant, rest };
		})
	};
}

async function reviewOf(match: Match, unassigned: Unassigned[]) {
	const proposals = await Promise.all(
		match.proposals.map(async ({ booking, statement, rest, early, byName }) => ({
			...(await named(statement.id)),
			...{ amount: booking.amount, bookingDate: booking.bookingDate, bankRef: booking.id, payer: booking.payer, text: booking.text },
			...{ rest, early, byName }
		}))
	);
	const imported = await Promise.all(
		match.imported.map(async ({ booking, statement }) => ({ ...(await named(statement.id)), amount: booking.amount, bookingDate: booking.bookingDate }))
	);
	return { proposals, imported, unassigned: unassigned.map(shown), ignored: match.ignored, batch: match.batch };
}

// ponytail: one payment after the other, no transaction: a payment recorded before a failure carries its bank
// reference (or date and amount), so the next upload does not propose it again
async function record(payments: { statementId: string; bookingDate: string; amount: string; bankRef: string }[]) {
	for (const { statementId, bookingDate, amount, bankRef } of payments) {
		const statement = await updateStatementStatus(statementId, 'paid', { paidDate: bookingDate, paidAmount: amount, bankRef });
		// #1016, as «Zahlungseingang festhalten»: a new PDF still to send names the amount before the part payment (code review 1516-1 C-2)
		if (statement?.newPdfToSend) await keepNewPdf(statementId).catch((error) => console.error('New PDF not kept:', error));
	}
}

// `today`: the Swiss day, from the caller; `choices`: what becomes of each credit not assigned (payment-choice.ts)
export async function importPayments(files: string[], today: string, confirm = false, choices: Record<string, string> = {}): Promise<PaymentImportReview> {
	if (!files.length) throw new CodedError('BANK_STATEMENT_ZIP_EMPTY', 'No camt file in the upload');
	const bookings = files.flatMap((xml) => withKeys(bookingsOf(xml)));
	const ignored = await ignoredBefore(bookings);
	const all = await statements();
	const match = matchBookings(bookings, all, today, (booking) => ignored.has(booking.id!));
	const unassigned = match.unassigned.map((credit) => ({ ...credit, options: optionsOf(credit, all, match.rests, today) }));
	const review = await reviewOf(match, unassigned);
	if (!confirm) return review;
	const { taken, back } = takenProposals(match.proposals, choices);
	const chosen = choose(unassigned, choices, back);
	const proposed = taken.map(({ booking, statement }) => ({ statement, booking, amount: booking.amount }));
	await record([...proposed, ...chosen.assigned].map(({ statement, booking, amount }) => ({ statementId: statement.id, bookingDate: booking.bookingDate, amount, bankRef: booking.id! })));
	await ignore(chosen.ignored);
	const partNow = stillOpen(chosen.assigned, match.rests, proposed, back);
	return { ...review, recorded: proposed.length + chosen.assigned.length, ignoredNow: chosen.ignored.length, partNow };
}
