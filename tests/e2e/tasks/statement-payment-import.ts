import { zipSync } from 'fflate';
import { camt054, type Credit } from '../fixtures/camt';
import type { Activity } from '../screenplay/actor';
import { Click, FailRequests, HoldRequests, Navigate, Upload, Wait } from '../screenplay/interactions';
import { successToast } from '../targets/form';
import {
	bankStatementFileInput,
	paymentImportButton,
	readBankStatementButton,
	readResult,
	takeOverPaymentsButton
} from '../targets/statement-payment-import';
import { pdfFile } from './tenant-documents';

const CREDITS = 'Gutschriften im Bankauszug';

// A credit booked on the landlord's account; the bank's reference is unique per scenario unless given (#1516)
export const noteCredit = (amount: string, bookingDate: string, statementId: string | null, id = `E2E-${crypto.randomUUID()}`): Activity => async (actor) =>
	actor.remember(CREDITS, [...(actor.recall<Credit[]>(CREDITS) ?? []), { id, amount, bookingDate, statementId }]);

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
