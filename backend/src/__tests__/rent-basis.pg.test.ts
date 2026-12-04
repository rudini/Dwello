/**
 * «Mietzinsgrundlage» (#1524): Referenzzinssatz, Landesindex der Konsumentenpreise with its month and the day of
 * the last Mietzinsfestsetzung, stored on the Mietvertrag (real PostgreSQL database)
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { callApi, sendJson } from './helpers/auth';
import { createRental } from './helpers/rental';

const token = crypto.randomUUID();
let rental: Awaited<ReturnType<typeof createRental>>;

const contract = async () =>
	(await (await callApi(`/api/v1/contracts/${rental.contract}`)).json()) as Record<string, unknown>;
const basis = ({ referenceRate, cpi, cpiMonth, rentFixedOn }: Record<string, unknown>) => ({
	referenceRate,
	cpi,
	cpiMonth,
	rentFixedOn
});

beforeAll(async () => {
	rental = await createRental(token, {
		startDate: '2020-01-01',
		endDate: '2020-12-31',
		monthlyAdvancePayment: '0'
	});
});

afterAll(async () => {
	await rental.remove();
});

describe('Mietzinsgrundlage', () => {
	it('ist ohne Angabe nicht erfasst', async () => {
		expect(basis(await contract())).toEqual({
			referenceRate: null,
			cpi: null,
			cpiMonth: null,
			rentFixedOn: null
		});
	});

	it('steht nach dem Speichern beim Mietvertrag', async () => {
		const sent = {
			referenceRate: '1.75',
			cpi: '106.9',
			cpiMonth: '2024-03-01',
			rentFixedOn: '2024-04-01'
		};
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, sent);
		expect(response.status).toBe(200);
		expect(basis(await contract())).toEqual({ ...sent, referenceRate: '1.7500', cpi: '106.90' });
	});

	it('steht auch beim Erfassen eines neuen Mietvertrags', async () => {
		const sent = {
			referenceRate: '1.25',
			cpi: '101.3',
			cpiMonth: '2020-11-01',
			rentFixedOn: '2020-12-01'
		};
		const created = await sendJson('POST', '/api/v1/contracts', {
			apartmentId: rental.apartment,
			tenantId: rental.tenant,
			startDate: '2021-01-01',
			baseRent: '950',
			monthlyAdvancePayment: '0',
			...sent
		});
		expect(created.status).toBe(201);
		const { id } = (await created.json()) as { id: string };
		const stored = (await (await callApi(`/api/v1/contracts/${id}`)).json()) as Record<
			string,
			unknown
		>;
		expect(basis(stored)).toEqual({ ...sent, referenceRate: '1.2500', cpi: '101.30' });
	});
});
