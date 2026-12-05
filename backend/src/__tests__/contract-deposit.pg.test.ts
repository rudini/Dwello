/**
 * Mietzinsdepot (#1518): amount, bank, account or deposit number, the day it was paid in and its state with a day,
 * per rental contract
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { callApi, sendJson } from './helpers/auth';
import { createRental } from './helpers/rental';

let rental: Awaited<ReturnType<typeof createRental>>;

const deposit = { amount: '2850.00', bank: 'Zürcher Kantonalbank', account: '1100-1234.567', paidOn: '2024-03-15', status: 'held', statusOn: null };
const put = (body: Record<string, unknown>) => sendJson('PUT', `/api/v1/contracts/${rental.contract}/deposit`, { ...deposit, ...body });
const stored = async () => ((await (await callApi(`/api/v1/contracts/${rental.contract}`)).json()) as { deposit: unknown }).deposit;

beforeAll(async () => {
	rental = await createRental(crypto.randomUUID(), { startDate: '2024-04-01', monthlyAdvancePayment: '0' });
});

afterAll(() => rental.remove());

describe('Mietzinsdepot', () => {
	it('hat ein neuer Mietvertrag keines', async () => {
		expect(await stored()).toBeNull();
	});

	it('speichert Betrag, Bank, Nummer und Einzahlung zum Mietvertrag', async () => {
		expect((await put({})).status).toBe(200);
		expect(await stored()).toEqual(deposit);
	});

	it('speichert die Freigabe mit ihrem Tag', async () => {
		expect((await put({ status: 'released', statusOn: '2025-04-30' })).status).toBe(200);
		expect(await stored()).toEqual({ ...deposit, status: 'released', statusOn: '2025-04-30' });
	});

	it('lehnt einen Stand ohne Tag ab und behält den gespeicherten', async () => {
		expect((await put({ status: 'release_requested', statusOn: null })).status).toBe(400);
		expect(await stored()).toMatchObject({ status: 'released', statusOn: '2025-04-30' });
	});

	// Fachreview 1518-1 V-4: freigegeben wird erst, was einbezahlt ist
	it('lehnt einen Tag der Freigabe vor der Einzahlung ab', async () => {
		const response = await put({ status: 'released', statusOn: '2024-03-14' });
		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ code: 'DEPOSIT_DATE_BEFORE_PAID_IN' });
	});

	it('vergisst den Tag, wenn das Mietzinsdepot wieder hinterlegt ist', async () => {
		expect((await put({ status: 'held', statusOn: '2025-04-30' })).status).toBe(200);
		expect(await stored()).toEqual(deposit);
	});

	it('lehnt einen Betrag ab, der kein Frankenbetrag ist', async () => {
		expect((await put({ amount: '-5' })).status).toBe(422);
	});

	// Fallback review PR #1540: «über 0» gilt auch ohne den Dialog
	it('lehnt einen Betrag von 0 ab', async () => {
		expect((await put({ amount: '0' })).status).toBe(422);
		expect((await put({ amount: '0.00' })).status).toBe(422);
	});

	// Fallback review PR #1540: ein Tag, den es nicht gibt, wird nicht als Tag vor der Einzahlung abgelehnt
	it('lehnt einen Tag ab, den es nicht gibt, und behält das gespeicherte', async () => {
		expect((await put({ paidOn: '2022-02-31' })).status).toBe(400);
		const response = await put({ status: 'released', statusOn: '2024-02-30' });
		expect(response.status).toBe(400);
		expect(await response.json()).not.toMatchObject({ code: 'DEPOSIT_DATE_BEFORE_PAID_IN' });
		expect(await stored()).toEqual(deposit);
	});

	it('meldet einen Mietvertrag, den es nicht gibt', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${crypto.randomUUID()}/deposit`, deposit);
		expect(response.status).toBe(404);
	});

	// Fachreview 1518-1 V-5: ein irrtümlich erfasstes Mietzinsdepot
	it('entfernt das Mietzinsdepot', async () => {
		expect((await sendJson('DELETE', `/api/v1/contracts/${rental.contract}/deposit`, {})).status).toBe(200);
		expect(await stored()).toBeNull();
	});
});
