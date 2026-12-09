import { zipSync } from 'fflate';
import { camt054, type Credit } from '../fixtures/camt';
import type { Activity } from '../screenplay/actor';
import { Click, FailRequests, HoldRequests, Navigate, Select, Upload, Wait } from '../screenplay/interactions';
import { successToast } from '../targets/form';
import {
	assignmentOf,
	proposalChoiceOf,
	bankStatementFileInput,
	paymentImportButton,
	readBankStatementButton,
	readResult,
	takeOverPaymentsButton
} from '../targets/statement-payment-import';
import { pdfFile } from './tenant-documents';

const CREDITS = 'Gutschriften im Bankauszug';

// A credit booked on the landlord's account; the bank's reference is unique per scenario unless given (#1516)
export const noteCredit = (amount: string, bookingDate: string, statementId: string | null, id = `E2E-${crypto.randomUUID()}`, payer?: string): Activity => async (actor) =>
	actor.remember(CREDITS, [...(actor.recall<Credit[]>(CREDITS) ?? []), { id, amount, bookingDate, statementId, payer }]);
// a credit without a QR reference, paid by `payer` (#1517)
export const noteCreditFrom = (amount: string, bookingDate: string, payer: string) =>
	noteCredit(amount, bookingDate, null, undefined, payer);

const uploadFile = (file: { name: string; mimeType: string; buffer: Buffer }): Activity => (actor) =>
	actor.attemptsTo(
		Navigate.to('/statements/payment-import'),
		Upload.theFile(file).into(bankStatementFileInput),
		Click.on(readBankStatementButton),
		Wait.until(readResult) // code review 1516-1 C-3
	);

export const uploadBankStatement = (asZip = false): Activity => (actor) => {
	const xml = Buffer.from(camt054(actor.recall<Credit[]>(CREDITS) ?? []));
	return actor.attemptsTo(
		uploadFile(
			asZip
				? { name: 'bankauszug.zip', mimeType: 'application/zip', buffer: Buffer.from(zipSync({ 'camt054.xml': xml })) }
				: { name: 'camt054.xml', mimeType: 'application/xml', buffer: xml }
		)
	);
};
export const uploadPdfAsBankStatement = uploadFile(pdfFile('notes.pdf'));
export const openPaymentImport = Click.on(paymentImportButton);
// done once the statements list confirms it
export const takeOverPayments: Activity = (actor) => actor.attemptsTo(Click.on(takeOverPaymentsButton), Wait.until(successToast));

// the form action «Zahlungen übernehmen» answers with an error, or not yet (Copilot review of #1536)
const CONFIRM = { '/confirm': '' };
export const failTakingOver = FailRequests.to('/statements/payment-import', CONFIRM);
export const holdTakingOver = HoldRequests.to('/statements/payment-import', CONFIRM);
export const startTakingOver = Click.on(takeOverPaymentsButton);

// what becomes of a credit not assigned (#1517): a statement, by its id, or «Ignorieren»
export const assignCredit = (amount: string, statementId: string) => Select.option({ value: statementId }).from(assignmentOf(amount));
export const ignoreCredit = (amount: string) => Select.option({ value: 'ignore' }).from(assignmentOf(amount));
// an overpayment: only the statement's open amount (fach-review 1517-1 V-1)
export const assignOpenAmount = (amount: string, statementId: string) => Select.option({ value: `rest:${statementId}` }).from(assignmentOf(amount));
// a proposed payment is not taken over now (#1590)
export const leaveProposalForLater = (tenant: string) => Select.option({ value: 'later' }).from(proposalChoiceOf(tenant));
