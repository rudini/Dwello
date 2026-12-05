/**
 * «Bankauszug hochladen» (#1516): the bank's files are read in memory, never stored nor logged (fach-review 1516-1,
 * privacy); the payments whose QR reference belongs to an open statement are proposed, and recorded only when the
 * Liegenschaftsverwalter confirms, each as «Zahlungseingang festhalten» records it, with the booking date
 */

import type { PaymentImportReview } from '../api/payment-import';
import { db } from '../db/connection';
import { utilityStatements } from '../db/schema';
import { bookingsOf } from './camt';
import { CodedError } from './coded-error';
import { matchBookings } from './payment-match';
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
			statementDate: utilityStatements.statementDate
		})
		.from(utilityStatements);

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

// `today`: the Swiss day, from the caller
export async function importPayments(files: string[], today: string, confirm = false): Promise<PaymentImportReview> {
	if (!files.length) throw new CodedError('BANK_STATEMENT_ZIP_EMPTY', 'No camt file in the upload');
	const match = matchBookings(files.flatMap(bookingsOf), await statements(), today);
	const proposals = await Promise.all(
		match.proposals.map(async ({ booking, statement, rest, early }) => ({
			...(await named(statement.id)),
			amount: booking.amount,
			bookingDate: booking.bookingDate,
			bankRef: booking.id,
			rest,
			early
		}))
	);
	const imported = await Promise.all(
		match.imported.map(async ({ booking, statement }) => ({ ...(await named(statement.id)), amount: booking.amount, bookingDate: booking.bookingDate }))
	);
	const review = { proposals, imported, unassigned: match.unassigned, batch: match.batch };
	if (!confirm) return review;
	// ponytail: one payment after the other, no transaction: a payment recorded before a failure carries its bank
	// reference (or date and amount), so the next upload does not propose it again
	for (const { statementId, bookingDate, amount, bankRef } of proposals) {
		const statement = await updateStatementStatus(statementId, 'paid', { paidDate: bookingDate, paidAmount: amount, bankRef: bankRef ?? undefined });
		// #1016, as «Zahlungseingang festhalten»: a new PDF still to send names the amount before the part payment (code review 1516-1 C-2)
		if (statement?.newPdfToSend) await keepNewPdf(statementId).catch((error) => console.error('New PDF not kept:', error));
	}
	return { ...review, recorded: proposals.length };
}
