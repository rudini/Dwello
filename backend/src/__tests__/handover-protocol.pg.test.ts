/**
 * Übergabeprotokoll (#1521): made for a contract's Einzug or Auszug and stored as a document of the tenant, with the
 * contract and the kind of handover (real PostgreSQL database)
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { callApi, sendJson } from './helpers/auth';
import { createRental } from './helpers/rental';
import { readPdf } from './helpers/pdf-text';
import { createTenant, deleteTenant } from '../services/tenant.service';
import { createContract, deleteContract } from '../services/contract.service';

const token = crypto.randomUUID();
let rental: Awaited<ReturnType<typeof createRental>>;

// a protocol with nothing counted unless the test says so
const handover = (body: object, contract = rental.contract) =>
	sendJson('POST', `/api/v1/contracts/${contract}/handover`, {
		meters: { electricity: '', water: '', heating: '' },
		keys: null,
		remarks: '',
		...body
	});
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
		const response = await handover({ kind: 'move_in', handoverDate: '2025-04-01', present: 'Anna Keller', entries: [] });
		expect(response.status).toBe(201);
		const { id } = (await response.json()) as { id: string };

		expect(await documentsOf(rental.tenant)).toContainEqual(
			expect.objectContaining({ id, type: 'upload', handover: 'move_in', contractId: rental.contract, mimeType: 'application/pdf' })
		);
		const file = Buffer.from(await (await callApi(`/api/v1/documents/${id}/pdf`)).arrayBuffer());
		expect(file.subarray(0, 5).toString()).toBe('%PDF-');
	});

	it('gibt es für einen unbekannten Mietvertrag nicht', async () => {
		const response = await handover({ kind: 'move_in', handoverDate: '2025-04-01', present: '', entries: [] }, crypto.randomUUID());
		expect(response.status).toBe(404);
	});

	it('schlägt beim Einzug den Vertragsbeginn, beim Auszug das Vertragsende vor, mit dem Mieter als anwesend', async () => {
		const moveIn = (await (await callApi(`/api/v1/contracts/${rental.contract}/handover/move_in`)).json()) as Record<string, unknown>;
		expect(moveIn).toMatchObject({ kind: 'move_in', handoverDate: '2025-04-01', tenantId: rental.tenant });
		// the landlord too, by the Firmenadresse of the settings (Fachreview 1521-1 V-5)
		expect(moveIn.present).toBe([`Anna Keller ${token}`, moveIn.landlord].filter(Boolean).join(', '));
		const moveOut = (await (await callApi(`/api/v1/contracts/${rental.contract}/handover/move_out`)).json()) as Record<string, unknown>;
		expect(moveOut).toMatchObject({ kind: 'move_out', handoverDate: '2026-03-31' });
	});

	// Fachreview 1521-1 V-3: the Zimmeranzahl of the Übergabetag, not today's
	it('zählt die Zimmer der Wohnung am Übergabetag', async () => {
		await sendJson('PUT', `/api/v1/apartments/${rental.apartment}`, { rooms: '4.5', sizeFrom: '2026-01-01' });
		const rooms = async (kind: string) =>
			((await (await callApi(`/api/v1/contracts/${rental.contract}/handover/${kind}`)).json()) as { rooms: { id: string }[] }).rooms.map((room) => room.id);
		expect(await rooms('move_in')).not.toContain('room-4');
		expect(await rooms('move_out')).toContain('room-4');
	});

	it('gibt es zum Auszug erst mit einem Vertragsende', async () => {
		const open = await createRental(`${token}-open`, { startDate: '2025-04-01', monthlyAdvancePayment: '150' });
		try {
			expect((await callApi(`/api/v1/contracts/${open.contract}/handover/move_out`)).status).toBe(404);
			expect((await handover({ kind: 'move_out', handoverDate: '2026-03-31', present: '', entries: [] }, open.contract)).status).toBe(404);
		} finally {
			await open.remove();
		}
	});

	it('druckt die erfassten Mängel, Zähler und Schlüssel in der Sprache des Mieters', async () => {
		const response = await handover({
			kind: 'move_out',
			handoverDate: '2026-03-31',
			present: 'Anna Keller',
			entries: [{ room: 'kitchen', item: 'floor', condition: 'defect', note: 'Brandfleck', liability: 'tenant' }],
			meters: { electricity: '4711', water: '', heating: '' },
			keys: 4,
			remarks: ''
		});
		const { id, title } = (await response.json()) as { id: string; title: string };
		expect(title).toBe('Übergabeprotokoll Auszug');
		const text = readPdf(Buffer.from(await (await callApi(`/api/v1/documents/${id}/pdf`)).arrayBuffer())).flowing;
		for (const expected of ['Brandfleck', 'Mieter haftet', '4711', 'Übergebene Schlüssel: 4', 'Wohnung 2.01, Testweg 1, 8400 Winterthur']) expect(text).toContain(expected);
	});

	// Fachreview 1521-1 M-1: a defect without a description, at Auszug without the liability, is no notice
	it('nimmt einen Mangel nur mit Beschreibung an, beim Auszug nur mit Haftung', async () => {
		const refused = (entry: object, kind = 'move_out') =>
			handover({ kind, handoverDate: '2026-03-31', present: '', entries: [{ room: 'kitchen', item: 'floor', condition: 'defect', ...entry }] });
		expect((await refused({ note: '  ', liability: 'wear' })).status).toBe(400);
		expect((await refused({ note: 'Kratzer' })).status).toBe(400);
		expect((await refused({ note: 'Kratzer' }, 'move_in')).status).toBe(201);
	});

	// Fachreview 1521-1 V-7: the Auszug protocol is still needed after the contract (Art. 256a OR, Mietzinsdepot)
	it('bleibt beim Mieter, wenn der Mietvertrag gelöscht wird', async () => {
		const other = await createRental(`${token}-deleted`, { startDate: '2025-04-01', monthlyAdvancePayment: '150' });
		try {
			const { id } = (await (await handover({ kind: 'move_in', handoverDate: '2025-04-01', present: '', entries: [] }, other.contract)).json()) as { id: string };
			expect((await callApi(`/api/v1/contracts/${other.contract}?confirmMistake=true`, { method: 'DELETE' })).status).toBe(204);
			expect(await documentsOf(other.tenant)).toContainEqual(expect.objectContaining({ id, contractId: null, handover: 'move_in' }));
			await callApi(`/api/v1/documents/${id}`, { method: 'DELETE' });
		} finally {
			await other.remove();
		}
	});

	// #1523, Art. 256a Abs. 1 OR: the new tenant can ask to see the protocol of the previous return
	describe('Auszugsprotokoll des Vormieters', () => {
		const previousOf = async (contract: string, kind = 'move_in') =>
			((await (await callApi(`/api/v1/contracts/${contract}/handover/${kind}`)).json()) as { previous: unknown }).previous;

		it('zeigt beim Einzug das neuste Auszugsprotokoll des vorangehenden Mietvertrags derselben Wohnung', async () => {
			const tenant = await createTenant({ firstName: 'Nina', lastName: `Roth ${token}` });
			const next = await createContract({
				apartmentId: rental.apartment,
				tenantId: tenant.id,
				baseRent: '1000',
				startDate: '2026-04-01',
				monthlyAdvancePayment: '150'
			});
			const elsewhere = await createRental(`${token}-elsewhere`, { startDate: '2024-04-01', endDate: '2026-03-31', monthlyAdvancePayment: '150' });
			try {
				const made = async (kind: string, contract = rental.contract) =>
					((await (await handover({ kind, handoverDate: '2026-03-31', present: '', entries: [] }, contract)).json()) as { id: string; createdAt: string });
				const moveOut = await made('move_out');
				await made('move_in'); // newer, but no return
				await made('move_out', elsewhere.contract); // another apartment
				expect(await previousOf(next.id)).toEqual({ documentId: moveOut.id, tenant: `Anna Keller ${token}`, createdAt: moveOut.createdAt });
				// the Auszug has no previous protocol, the first contract of the apartment none
				expect(await previousOf(next.id, 'move_out')).toBeUndefined();
				expect(await previousOf(rental.contract)).toBeNull();
			} finally {
				for (const { id } of await documentsOf(elsewhere.tenant)) await callApi(`/api/v1/documents/${id}`, { method: 'DELETE' });
				await elsewhere.remove();
				await deleteContract(next.id, true);
				await deleteTenant(tenant.id);
			}
		});

		// Fachreview 1523-1 V-4: a follow-up contract of the same tenant has no Vormieter, and older contracts do not count
		it('gibt es beim Folgevertrag desselben Mieters nicht', async () => {
			const own = await createRental(`${token}-own`, { startDate: '2024-04-01', endDate: '2025-03-31', monthlyAdvancePayment: '150' });
			const followUp = await createContract({
				apartmentId: own.apartment,
				tenantId: own.tenant,
				baseRent: '1000',
				startDate: '2025-04-01',
				monthlyAdvancePayment: '150'
			});
			try {
				await handover({ kind: 'move_out', handoverDate: '2025-03-31', present: '', entries: [] }, own.contract);
				expect(await previousOf(followUp.id)).toBeNull();
			} finally {
				for (const { id } of await documentsOf(own.tenant)) await callApi(`/api/v1/documents/${id}`, { method: 'DELETE' });
				await own.remove();
			}
		});

		// Gemini review on #1578: an older tenant's protocol is never reached past the contract just before, whether that
		// contract has no protocol or the same tenant has it
		it('nimmt nie das Protokoll eines älteren Mietvertrags', async () => {
			const rentals = await Promise.all(
				['without', 'same'].map((what) =>
					createRental(`${token}-${what}`, { startDate: '2023-04-01', endDate: '2024-03-31', monthlyAdvancePayment: '150' })
				)
			);
			const tenants = await Promise.all(
				['Mia', 'Tom'].map((firstName) => createTenant({ firstName, lastName: `${token}-older` }))
			);
			const contract = (apartmentId: string, tenantId: string, startDate: string, endDate?: string) =>
				createContract({ apartmentId, tenantId, baseRent: '1000', startDate, endDate, monthlyAdvancePayment: '150' });
			try {
				for (const { contract: older } of rentals)
					await handover({ kind: 'move_out', handoverDate: '2024-03-31', present: '', entries: [] }, older);
				const [without, same] = rentals;
				const [mia, tom] = tenants;
				// a Vormieter without a protocol
				await contract(without.apartment, mia.id, '2024-04-01', '2025-03-31');
				expect(await previousOf((await contract(without.apartment, tom.id, '2025-04-01')).id)).toBeNull();
				// a follow-up contract of the same tenant
				await contract(same.apartment, tom.id, '2024-04-01', '2025-03-31');
				expect(await previousOf((await contract(same.apartment, tom.id, '2025-04-01')).id)).toBeNull();
			} finally {
				for (const rental of rentals) {
					for (const { id } of await documentsOf(rental.tenant)) await callApi(`/api/v1/documents/${id}`, { method: 'DELETE' });
					await rental.remove();
				}
				for (const { id } of tenants) await deleteTenant(id);
			}
		});
	});
});
