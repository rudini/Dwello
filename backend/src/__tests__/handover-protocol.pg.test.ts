/**
 * Übergabeprotokoll (#1521): made for a contract's Einzug or Auszug and stored as a document of the tenant, with the
 * contract and the kind of handover (real PostgreSQL database)
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { callApi, sendJson } from './helpers/auth';
import { createRental } from './helpers/rental';

const token = crypto.randomUUID();
let rental: Awaited<ReturnType<typeof createRental>>;

const handover = (body: object, contract = rental.contract) => sendJson('POST', `/api/v1/contracts/${contract}/handover`, body);
const documentsOf = async (tenant: string) =>
	((await (await callApi(`/api/v1/documents?tenantId=${tenant}`)).json()) as { data: Record<string, unknown>[] }).data;

beforeAll(async () => {
	rental = await createRental(token, { startDate: '2025-04-01', endDate: '2026-03-31', monthlyAdvancePayment: '150' });
});

afterAll(async () => {
	for (const { id } of await documentsOf(rental.tenant)) await callApi(`/api/v1/documents/${id}`, { method: 'DELETE' });
	await rental.remove();
});

describe('Übergabeprotokoll', () => {
	it('liegt als PDF beim Mieter, mit Mietvertrag und Art der Übergabe', async () => {
		const response = await handover({ kind: 'move_in', handoverDate: '2025-04-01', present: 'Anna Keller', defects: [] });
		expect(response.status).toBe(201);
		const { id } = (await response.json()) as { id: string };

		expect(await documentsOf(rental.tenant)).toContainEqual(
			expect.objectContaining({ id, type: 'upload', handover: 'move_in', contractId: rental.contract, mimeType: 'application/pdf' })
		);
		const file = Buffer.from(await (await callApi(`/api/v1/documents/${id}/pdf`)).arrayBuffer());
		expect(file.subarray(0, 5).toString()).toBe('%PDF-');
	});

	it('gibt es für einen unbekannten Mietvertrag nicht', async () => {
		const response = await handover({ kind: 'move_in', handoverDate: '2025-04-01', present: '', defects: [] }, crypto.randomUUID());
		expect(response.status).toBe(404);
	});
});
