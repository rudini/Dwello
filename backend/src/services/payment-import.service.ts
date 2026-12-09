/**
 * «Bankauszug hochladen» (#1516, #1517): the bank's files are read in memory, never stored nor logged (fach-review
 * 1516-1, privacy); the payments of open statements are proposed, the other credits listed with their reason. Nothing
 * is recorded until the Liegenschaftsverwalter confirms: each payment as «Zahlungseingang festhalten» records it, with
 * the booking date, and the credits he ignored with their bank reference, day and amount only (fach-review 1517-1 R-1)
 */

import { createHmac } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import type { PaymentImportReview } from '../api/payment-import';
import { db } from '../db/connection';
import { ignoredBankCredits, tenants, utilityStatements } from '../db/schema';
import { JWT_SECRET } from '../middleware/auth';
import { bookingsOf, type Booking } from './camt';
import { CodedError } from './coded-error';
import { matchBookings } from './payment-match';
import { formatCHF, roundToRappen } from './pdf-format';
import { updateStatementStatus } from './statement.service';
import { getStatement } from './statement-query.service';
import { keepNewPdf } from './statement-send.service';

// ponytail: every statement's QR reference is computed; a column with the reference when there are thousands
const statements = () =>
	db
		.select({
			id: utilityStatements.id,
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

// A credit without the bank's reference is found again by a key of the server: the same file gives the same key, the
// stored key does not give away the payer's name (fach-review 1517-1 R-2)
const keyOf = (booking: Booking) =>
	`h:${createHmac('sha256', `bank-credit:${JWT_SECRET}`).update([booking.bookingDate, booking.amount, booking.payer, booking.text].join('\n')).digest('hex')}`;

const ignoredOf = async (bookings: Booking[]) => {
	const refs = bookings.map((booking) => booking.id!);
	const rows = refs.length ? await db.select({ bankRef: ignoredBankCredits.bankRef }).from(ignoredBankCredits).where(inArray(ignoredBankCredits.bankRef, refs)) : [];
	return new Set(rows.map((row) => row.bankRef));
};

const valueOf = (option: { kind: 'statement' | 'rest'; statement: { id: string } }) =>
	option.kind === 'rest' ? `rest:${option.statement.id}` : option.statement.id;

// `today`: the Swiss day, from the caller; `choices`: per credit not assigned, a statement (an option's value) or
// «ignore»; one the review does not offer counts as «Später entscheiden»
export async function importPayments(files: string[], today: string, confirm = false, choices: Record<string, string> = {}): Promise<PaymentImportReview> {
	if (!files.length) throw new CodedError('BANK_STATEMENT_ZIP_EMPTY', 'No camt file in the upload');
	const bookings = files.flatMap(bookingsOf).map((booking) => ({ ...booking, id: booking.id ?? keyOf(booking) }));
	const ignored = await ignoredOf(bookings);
	const match = matchBookings(bookings, await statements(), today, (booking) => ignored.has(booking.id!));
	const proposals = await Promise.all(
		match.proposals.map(async ({ booking, statement, rest, early, byName }) => ({
			...(await named(statement.id)),
			amount: booking.amount,
			bookingDate: booking.bookingDate,
			bankRef: booking.id,
			rest,
			early,
			byName,
			payer: booking.payer,
			text: booking.text
		}))
	);
	const imported = await Promise.all(
		match.imported.map(async ({ booking, statement }) => ({ ...(await named(statement.id)), amount: booking.amount, bookingDate: booking.bookingDate }))
	);
	const unassigned = await Promise.all(
		match.unassigned.map(async ({ booking, reason: { statement, ...reason }, options }) => {
			const of = statement && (await named(statement.id));
			return {
				key: booking.id!,
				amount: booking.amount,
				bookingDate: booking.bookingDate,
				payer: booking.payer,
				text: booking.text,
				reason: { ...reason, ...(of && { statementNumber: of.statementNumber, tenant: of.tenant, periodEnd: of.periodEnd }) },
				options: await Promise.all(
					options.map(async (option) => {
						const { statementNumber, tenant } = await named(option.statement.id);
						return { value: valueOf(option), kind: option.kind, statementNumber, tenant, rest: option.rest };
					})
				)
			};
		})
	);
	const review = { proposals, imported, unassigned, ignored: match.ignored, batch: match.batch };
	if (!confirm) return review;
	const toIgnore = match.unassigned.filter(({ booking }) => choices[booking.id!] === 'ignore').map(({ booking }) => booking);
	const assigned = match.unassigned.flatMap(({ booking, options }) => {
		const option = options.find((o) => valueOf(o) === choices[booking.id!]);
		return option ? [{ booking, option, amount: option.kind === 'rest' ? option.rest : booking.amount }] : [];
	});
	// several credits on one statement: together at most its open amount after the proposals (fach-review 1517-1 V-4)
	for (const { option } of assigned) {
		const total = roundToRappen(assigned.filter((a) => a.option.statement.id === option.statement.id).reduce((sum, a) => sum + Number(a.amount), 0));
		if (total > Number(option.rest)) {
			const { statementNumber } = await named(option.statement.id);
			throw new CodedError('BANK_STATEMENT_ASSIGN_TOO_MUCH', 'Credits above the open amount', { number: statementNumber, rest: `CHF ${formatCHF(Number(option.rest))}` });
		}
	}
	const payments = [
		...proposals.map(({ statementId, bookingDate, amount, bankRef }) => ({ statementId, bookingDate, amount, bankRef })),
		...assigned.map(({ booking, option, amount }) => ({ statementId: option.statement.id, bookingDate: booking.bookingDate, amount, bankRef: booking.id }))
	];
	// ponytail: one payment after the other, no transaction: a payment recorded before a failure carries its bank
	// reference (or date and amount), so the next upload does not propose it again
	for (const { statementId, bookingDate, amount, bankRef } of payments) {
		const statement = await updateStatementStatus(statementId, 'paid', { paidDate: bookingDate, paidAmount: amount, bankRef: bankRef ?? undefined });
		// #1016, as «Zahlungseingang festhalten»: a new PDF still to send names the amount before the part payment (code review 1516-1 C-2)
		if (statement?.newPdfToSend) await keepNewPdf(statementId).catch((error) => console.error('New PDF not kept:', error));
	}
	if (toIgnore.length)
		await db
			.insert(ignoredBankCredits)
			.values(toIgnore.map((booking) => ({ bankRef: booking.id!, bookingDate: booking.bookingDate, amount: booking.amount })))
			.onConflictDoNothing();
	return { ...review, recorded: payments.length, ignoredNow: toIgnore.length };
}
