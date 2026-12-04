/**
 * #1516: a bank statement uploaded proposes the payments with a statement's QR reference, records them only when the
 * Liegenschaftsverwalter confirms, as «Zahlungseingang festhalten» does, and never twice
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { utilityStatements } from '../db/schema';
import { statementQRReference } from '../services/qr-bill.service';
import { swissToday } from '../services/today';
import { sendJson } from './helpers/auth';
import { createRental } from './helpers/rental';

const token = crypto.randomUUID();
let rental: Awaited<ReturnType<typeof createRental>>;
let statementId: string;
const today = swissToday();

const camt = (amount: string, bankRef: string) => `<?xml version="1.0"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><BkToCstmrDbtCdtNtfctn><Ntfctn><Ntry>
<Amt Ccy="CHF">${amount}</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>${today}</Dt></BookgDt>
<AcctSvcrRef>${bankRef}</AcctSvcrRef><NtryDtls><TxDtls><RmtInf><Strd><CdtrRefInf><Ref>${statementQRReference(statementId)}</Ref></CdtrRefInf></Strd></RmtInf></TxDtls></NtryDtls>
</Ntry></Ntfctn></BkToCstmrDbtCdtNtfctn></Document>`;
const upload = async (files: string[], confirm?: boolean) => {
	const response = await sendJson('POST', '/api/v1/statements/payment-import', { files, confirm });
	return { status: response.status, body: (await response.json()) as Record<string, unknown> & { proposals: Record<string, unknown>[]; imported: Record<string, unknown>[] } };
};
const statement = async () => (await db.select().from(utilityStatements).where(eq(utilityStatements.id, statementId)))[0];

beforeAll(async () => {
	rental = await createRental(token, { startDate: '2024-01-01', monthlyAdvancePayment: '150' });
	const response = await sendJson('POST', '/api/v1/statements/generate', {
		contractId: rental.contract,
		buildingId: rental.building,
		periodStart: '2024-01-01',
		periodEnd: '2024-12-31'
	});
	statementId = ((await response.json()) as { id: string }).id;
	await db.update(utilityStatements).set({ balance: '442.90' }).where(eq(utilityStatements.id, statementId));
	await sendJson('PUT', `/api/v1/statements/${statementId}/status`, { status: 'sent' });
});

afterAll(async () => {
	await db.delete(utilityStatements).where(eq(utilityStatements.id, statementId)); // a sent one, which the API keeps
	await rental.remove();
});

describe('Bankauszug hochladen', () => {
	const bankRef = `B-${token}`;

	it('schlägt die Teilzahlung mit Mieter, Abrechnung und Rest vor und hält vor der Bestätigung nichts fest', async () => {
		const { status, body } = await upload([camt('100.00', bankRef)]);
		expect(status).toBe(200);
		expect(body.proposals).toEqual([
			expect.objectContaining({
				statementId,
				tenant: `Anna Keller ${token}`,
				apartment: '2.01',
				periodStart: '2024-01-01',
				periodEnd: '2024-12-31',
				amount: '100.00',
				bookingDate: today,
				rest: '342.90',
				early: false
			})
		]);
		expect(body).toMatchObject({ imported: [], unassigned: 0, batch: false });
		expect((await statement()).payments).toEqual([]);
	});

	it('hält die bestätigte Zahlung mit dem Buchungsdatum und der Bankreferenz fest, wie «Zahlungseingang festhalten»', async () => {
		const { status, body } = await upload([camt('100.00', bankRef)], true);
		expect(status).toBe(200);
		expect(body).toMatchObject({ recorded: 1 });
		const after = await statement();
		expect(after).toMatchObject({ status: 'sent', paidAmount: '100.00' });
		expect(after.payments).toEqual([expect.objectContaining({ date: today, amount: '100.00', bankRef })]);
	});

	it('nennt dieselbe Gutschrift beim zweiten Hochladen als bereits übernommen und hält sie nicht noch einmal fest', async () => {
		const { body } = await upload([camt('100.00', bankRef)], true);
		expect(body.proposals).toEqual([]);
		expect(body.imported).toEqual([expect.objectContaining({ statementId, tenant: `Anna Keller ${token}`, amount: '100.00', bookingDate: today })]);
		expect(body).toMatchObject({ recorded: 0 });
		expect((await statement()).payments).toHaveLength(1);
	});

	it('weist eine Datei zurück, die kein Bankauszug ist, und einen Upload ohne Datei', async () => {
		expect(await upload(['%PDF-1.7'])).toMatchObject({ status: 400, body: { code: 'BANK_STATEMENT_NOT_CAMT' } });
		expect(await upload([])).toMatchObject({ status: 400, body: { code: 'BANK_STATEMENT_ZIP_EMPTY' } });
	});
});
