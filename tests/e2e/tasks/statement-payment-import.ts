import { zipSync } from 'fflate';
import { statementQRReference } from '../../../backend/src/services/qr-bill.service';
import type { Activity } from '../screenplay/actor';
import { Click, Navigate, Upload } from '../screenplay/interactions';
import {
	bankStatementFileInput,
	paymentImportButton,
	readBankStatementButton,
	takeOverPaymentsButton
} from '../targets/statement-payment-import';
import { pdfFile } from './tenant-documents';

type Credit = { id: string; amount: string; bookingDate: string; reference: string | null };
const CREDITS = 'Gutschriften im Bankauszug';

// A credit booked on the landlord's account; the bank's reference is unique per scenario, the QR reference the
// statement's own (#1516)
export const noteCredit = (amount: string, bookingDate: string, statementId: string | null): Activity => async (actor) =>
	actor.remember(CREDITS, [
		...(actor.recall<Credit[]>(CREDITS) ?? []),
		{ id: `E2E-${crypto.randomUUID()}`, amount, bookingDate, reference: statementId && statementQRReference(statementId) }
	]);

// The credits as a camt.054 notification, as PostFinance delivers QR payments
const camt054 = (credits: Credit[]) => `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><BkToCstmrDbtCdtNtfctn><Ntfctn>${credits
	.map(
		(credit) => `<Ntry><Amt Ccy="CHF">${credit.amount}</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts>
<BookgDt><Dt>${credit.bookingDate}</Dt></BookgDt><AcctSvcrRef>${credit.id}</AcctSvcrRef>${
			credit.reference
				? `<NtryDtls><TxDtls><RmtInf><Strd><CdtrRefInf><Tp><CdOrPrtry><Prtry>QRR</Prtry></CdOrPrtry></Tp><Ref>${credit.reference}</Ref></CdtrRefInf></Strd></RmtInf></TxDtls></NtryDtls>`
				: ''
		}</Ntry>`
	)
	.join('')}</Ntfctn></BkToCstmrDbtCdtNtfctn></Document>
`;

const uploadFile = (file: { name: string; mimeType: string; buffer: Buffer }): Activity => (actor) =>
	actor.attemptsTo(
		Navigate.to('/statements/payment-import'),
		Upload.theFile(file).into(bankStatementFileInput),
		Click.on(readBankStatementButton)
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
export const uploadPdfAsBankStatement = uploadFile(pdfFile('kontoauszug.pdf'));
export const openPaymentImport = Click.on(paymentImportButton);
export const takeOverPayments = Click.on(takeOverPaymentsButton);
