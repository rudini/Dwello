/**
 * #1508: input the API takes only within bounds
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { rentalContracts } from '../db/schema';
import { sendJson } from './helpers/auth';
import { createRental } from './helpers/rental';

let rental: Awaited<ReturnType<typeof createRental>>;
beforeAll(async () => {
	rental = await createRental(crypto.randomUUID(), { startDate: '2024-01-01', monthlyAdvancePayment: '100' });
});
afterAll(() => rental.remove());

describe('Mietvertrag', () => {
	// no screen stores a contract PDF; the API takes none, so no oversized string reaches the database
	it('speichert kein PDF aus der Anfrage', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, { baseRent: '1000', contractPdf: 'A'.repeat(100_000) });

		expect(response.status).toBe(200);
		const [row] = await db.select({ pdf: rentalContracts.contractPdf }).from(rentalContracts).where(eq(rentalContracts.id, rental.contract));
		expect(row.pdf).toBeNull();
	});
});

describe('Formel eines Verteilschlüssels', () => {
	for (const [method, path] of [['POST', '/api/v1/distribution-keys/test-formula']] as const) {
		it('weist eine zu lange Formel ab', async () => {
			expect((await sendJson(method, path, { formula: '1+'.repeat(1000) + '1' })).status).toBe(422);
		});
	}
});

describe('Rechnung aus Seitenbildern', () => {
	it('weist ein zu grosses Seitenbild ab', async () => {
		const page = `data:image/png;base64,${'A'.repeat(15_000_000)}`;
		const response = await sendJson('POST', '/api/v1/invoices/extract', { buildingId: rental.building, fileName: 'x.png', pages: [page] });

		expect(response.status).toBe(422);
	});
});
