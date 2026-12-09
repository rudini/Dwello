import { statementQRReference } from '../../../backend/src/services/qr-bill.service';

// `payer`: the name of the account holder who paid, as the bank gives it (#1517)
export type Credit = { id: string; amount: string; bookingDate: string; statementId: string | null; payer?: string };

/** Credits as a camt.054 notification, as PostFinance delivers QR payments; the QR reference is the statement's (#1516) */
export const camt054 = (credits: Credit[]) => `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><BkToCstmrDbtCdtNtfctn><Ntfctn>${credits
	.map(
		(credit) => `<Ntry><Amt Ccy="CHF">${credit.amount}</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts>
<BookgDt><Dt>${credit.bookingDate}</Dt></BookgDt><AcctSvcrRef>${credit.id}</AcctSvcrRef>${
			credit.statementId || credit.payer
				? `<NtryDtls><TxDtls>${credit.payer ? `<RltdPties><Dbtr><Pty><Nm>${credit.payer}</Nm></Pty></Dbtr></RltdPties>` : ''}${
						credit.statementId
							? `<RmtInf><Strd><CdtrRefInf><Tp><CdOrPrtry><Prtry>QRR</Prtry></CdOrPrtry></Tp><Ref>${statementQRReference(credit.statementId)}</Ref></CdtrRefInf></Strd></RmtInf>`
							: '<RmtInf><Ustrd>Nebenkosten 2024</Ustrd></RmtInf>'
					}</TxDtls></NtryDtls>`
				: ''
		}</Ntry>`
	)
	.join('')}</Ntfctn></BkToCstmrDbtCdtNtfctn></Document>
`;
