/**
 * #1516: a bank statement uploaded proposes the payments with a statement's QR reference, records them only when the
 * Liegenschaftsverwalter confirms, as «Zahlungseingang festhalten» does, and never twice
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../db/connection';
import { ignoredBankCredits, utilityStatements } from '../db/schema';
import { statementQRReference } from '../services/qr-bill.service';
import { swissToday } from '../services/today';
import type { PaymentImportReview } from '../api/payment-import';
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
		expect(body).toMatchObject({ imported: [], unassigned: [], ignored: 0, batch: false });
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

// #1517: credits without a matching QR reference, assigned by hand or ignored
describe('Bankauszug ohne QR-Referenz', () => {
	const run = crypto.randomUUID();
	const tenant = () => `Anna Keller ${token}`;
	const credit = (amount: string, bankRef: string | null, payer: string, text = 'Nebenkosten 2024') => `<Ntry>
<Amt Ccy="CHF">${amount}</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>${today}</Dt></BookgDt>
${bankRef ? `<AcctSvcrRef>${bankRef}</AcctSvcrRef>` : ''}<NtryDtls><TxDtls><RltdPties><Dbtr><Pty><Nm>${payer}</Nm></Pty></Dbtr></RltdPties><RmtInf><Ustrd>${text}</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>`;
	const file = (...credits: string[]) =>
		`<?xml version="1.0"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08"><BkToCstmrDbtCdtNtfctn><Ntfctn>${credits.join('')}</Ntfctn></BkToCstmrDbtCdtNtfctn></Document>`;
	const read = async (xml: string, choices?: Record<string, string>) => {
		const response = await sendJson('POST', '/api/v1/statements/payment-import', { files: [xml], confirm: !!choices, choices });
		return { status: response.status, body: (await response.json()) as PaymentImportReview & { code?: string; params?: Record<string, string> } };
	};
	const ref = (name: string) => `${name}-${run}`;

	afterAll(async () => {
		await db.delete(ignoredBankCredits).where(inArray(ignoredBankCredits.bankRef, [ref('IGN'), ref('IGN-L'), ref('NAME-OVER')]));
	});

	it('nennt eine nicht zugeordnete Gutschrift mit Auftraggeber, Mitteilung, Grund und den Abrechnungen, auf die sie passt', async () => {
		const { body } = await read(file(credit('40.00', ref('FREMD'), 'Max Muster', 'Spende')));
		const unassigned = body.unassigned.find((u) => u.key === ref('FREMD'))!;
		expect(unassigned).toMatchObject({ amount: '40.00', bookingDate: today, payer: 'Max Muster', text: 'Spende', reason: { code: 'none' } });
		expect(unassigned.options).toContainEqual({ value: statementId, kind: 'statement', statementNumber: expect.any(String), tenant: tenant(), rest: '342.90' });
	});

	it('schlägt eine Gutschrift mit dem offenen Betrag und dem Namen vor, mit Auftraggeber und Mitteilung', async () => {
		const { body } = await read(file(credit('342.90', ref('NAME'), tenant())));
		expect(body.proposals).toEqual([expect.objectContaining({ statementId, byName: true, payer: tenant(), text: 'Nebenkosten 2024', bankRef: ref('NAME') })]);
	});

	// #1590
	it('hält einen Vorschlag nicht fest, den der Liegenschaftsverwalter für später offen lässt, und schlägt ihn wieder vor', async () => {
		const xml = file(credit('342.90', ref('LATER'), tenant()), credit('80.00', ref('IGN-L'), 'Miete Muster'));
		const before = (await statement()).payments.length;
		const { status, body } = await read(xml, { [ref('LATER')]: 'later', [ref('IGN-L')]: 'ignore' });
		expect(status).toBe(200);
		expect(body).toMatchObject({ recorded: 0, ignoredNow: 1 });
		expect((await statement()).payments).toHaveLength(before);
		expect((await read(file(credit('342.90', ref('LATER'), tenant())))).body.proposals).toHaveLength(1);
	});

	it('weist Zuordnungen zurück, die zusammen mehr als den offenen Betrag ergeben, und hält nichts fest', async () => {
		const xml = file(credit('40.00', ref('FREMD'), 'Max Muster'), credit('320.00', ref('FREMD2'), 'Max Muster'));
		const { status, body } = await read(xml, { [ref('FREMD')]: statementId, [ref('FREMD2')]: statementId });
		expect(status).toBe(400);
		expect(body).toMatchObject({ code: 'BANK_STATEMENT_ASSIGN_TOO_MUCH', params: { number: expect.any(String), rest: 'CHF 342.90' } });
		expect((await statement()).payments).toHaveLength(1);
	});

	it('hält eine von Hand zugeordnete Gutschrift fest und speichert eine ignorierte ohne den Namen', async () => {
		const xml = file(credit('40.00', ref('FREMD'), 'Max Muster'), credit('80.00', ref('IGN'), 'Miete Muster'));
		const { status, body } = await read(xml, { [ref('FREMD')]: statementId, [ref('IGN')]: 'ignore' });
		expect(status).toBe(200);
		expect(body).toMatchObject({ recorded: 1, ignoredNow: 1, partNow: true });
		expect((await statement()).payments.at(-1)).toMatchObject({ date: today, amount: '40.00', bankRef: ref('FREMD') });
		expect(await db.select().from(ignoredBankCredits).where(eq(ignoredBankCredits.bankRef, ref('IGN')))).toEqual([
			{ bankRef: ref('IGN'), bookingDate: today, amount: '80.00', ignoredAt: expect.any(Date) }
		]);
		const again = await read(xml);
		expect(again.body).toMatchObject({ unassigned: [], ignored: 1 });
		expect(again.body.imported).toContainEqual(expect.objectContaining({ statementId, amount: '40.00' }));
	});

	it('zählt zwei gleiche Gutschriften ohne Bankreferenz in einer Datei einzeln, dieselbe aus zwei Dateien einmal (fach-review 1517-2 V-14)', async () => {
		const twice = file(credit('40.00', null, `Max Muster ${run}`), credit('40.00', null, `Max Muster ${run}`));
		const response = await sendJson('POST', '/api/v1/statements/payment-import', { files: [twice, twice] });
		const { unassigned } = (await response.json()) as PaymentImportReview;
		const keys = unassigned.filter((u) => u.payer === `Max Muster ${run}`).map((u) => u.key);
		expect(keys).toEqual([expect.stringMatching(/^h:[0-9a-f]{64}$/), `${keys[0]}:2`]);
	});

	it('hält bei einer Überzahlung mit dem Namen den offenen Betrag fest, und die Abrechnung ist bezahlt', async () => {
		const { body } = await read(file(credit('500.00', ref('NAME-OVER'), tenant())));
		const [over] = body.unassigned;
		expect(over).toMatchObject({ reason: { code: 'other_amount', rest: '302.90' }, options: [{ value: `rest:${statementId}`, kind: 'rest', rest: '302.90' }] });
		const { body: done } = await read(file(credit('500.00', ref('NAME-OVER'), tenant())), { [ref('NAME-OVER')]: `rest:${statementId}` });
		expect(done).toMatchObject({ recorded: 1, partNow: false });
		expect(await statement()).toMatchObject({ status: 'paid', paidAmount: '442.90' });
		expect((await statement()).payments.at(-1)).toMatchObject({ amount: '302.90', bankRef: ref('NAME-OVER') });
	});

	it('gibt einer Gutschrift ohne Bankreferenz einen Schlüssel ohne den Namen im Klartext', async () => {
		const { body } = await read(file(credit('7.00', null, 'Max Muster')));
		const [key] = body.unassigned.map((u) => u.key);
		expect(key).toMatch(/^h:[0-9a-f]{64}$/);
		expect((await read(file(credit('7.00', null, 'Max Muster')))).body.unassigned[0].key).toBe(key);
	});
});
