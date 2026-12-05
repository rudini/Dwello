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
const basis = ({
	referenceRate,
	cpi,
	cpiMonth,
	cpiBase,
	rentFixedOn
}: Record<string, unknown>) => ({
	referenceRate,
	cpi,
	cpiMonth,
	cpiBase,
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
			cpiBase: null,
			rentFixedOn: null
		});
	});

	it('steht nach dem Speichern beim Mietvertrag', async () => {
		const sent = {
			referenceRate: '1.75',
			cpi: '106.9',
			cpiMonth: '2024-03-01',
			cpiBase: '2020-12-01',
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
			cpiBase: '2015-12-01',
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

	it('lehnt eine ungültige Mietzinsgrundlage je Feld ab und lässt die gespeicherte stehen', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, {
			referenceRate: '1.8',
			cpi: '106.9',
			cpiMonth: null,
			cpiBase: null,
			rentFixedOn: '2024-04-01'
		});
		expect(response.status).toBe(400);
		const body = (await response.json()) as {
			code: string;
			causes: { code: string; params: { field: string } }[];
		};
		expect(body.code).toBe('RENT_BASIS_RATE_STEP');
		expect(body.causes.map(({ code, params }) => `${params.field} ${code}`)).toEqual([
			'referenceRate RENT_BASIS_RATE_STEP',
			'cpiMonth RENT_BASIS_CPI_MONTH_MISSING',
			'cpiBase RENT_BASIS_CPI_BASE_MISSING'
		]);
		expect((await contract()).referenceRate).toBe('1.7500');
	});

	it('prüft einen geänderten Wert mit den gespeicherten', async () => {
		const response = await sendJson('PUT', `/api/v1/contracts/${rental.contract}`, {
			cpiMonth: '2024-05-01'
		});
		expect(((await response.json()) as { code: string }).code).toBe(
			'RENT_BASIS_CPI_MONTH_AFTER_FIXING'
		);
	});
});
