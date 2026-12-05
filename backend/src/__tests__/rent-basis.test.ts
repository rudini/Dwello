/** «Mietzinsgrundlage» (#1524): the checks of Fachreview 1524-1 V-2, each refusal at its field */
import { describe, expect, it } from 'bun:test';
import { checkRentBasis, rentBasisErrors } from '../services/rent-basis';

const today = '2026-12-04';
const cpi = {
	cpi: '106.9',
	cpiMonth: '2024-03-01',
	cpiBase: '2020-12-01',
	rentFixedOn: '2024-04-01'
};
const codes = (basis: Parameters<typeof rentBasisErrors>[0]) =>
	rentBasisErrors(basis, today).map(({ code, params }) => `${params.field} ${code}`);

describe('Mietzinsgrundlage prüfen', () => {
	it('lässt eine leere, eine ganze und eine teilweise erfasste Mietzinsgrundlage zu', () => {
		expect(codes({})).toEqual([]);
		expect(
			codes({ referenceRate: null, cpi: null, cpiMonth: null, cpiBase: null, rentFixedOn: null })
		).toEqual([]);
		expect(codes({ referenceRate: '1.75', ...cpi })).toEqual([]);
		expect(codes({ referenceRate: '1.7500', ...cpi, cpi: '106.90' })).toEqual([]); // as stored
		expect(codes({ referenceRate: '1.75', rentFixedOn: '2024-04-01' })).toEqual([]);
		expect(codes(cpi)).toEqual([]);
	});

	it('verlangt seit 2010 Viertelprozente, davor nicht', () => {
		expect(codes({ referenceRate: '1.8', rentFixedOn: '2010-01-01' })).toEqual([
			'referenceRate RENT_BASIS_RATE_STEP'
		]);
		expect(codes({ referenceRate: '3.125', rentFixedOn: '2009-12-31' })).toEqual([]);
	});

	it('lehnt einen Referenzzinssatz über 10, von 0 oder mit mehr als drei Stellen ab', () => {
		for (const referenceRate of ['12', '0', '1.2345', 'abc', '10.001'])
			expect(codes({ referenceRate, rentFixedOn: '2008-01-01' })).toEqual([
				'referenceRate RENT_BASIS_RATE'
			]);
		expect(codes({ referenceRate: '10', rentFixedOn: '2008-01-01' })).toEqual([]);
	});

	it('lehnt einen Landesindex von 0 oder ab 1000 ab', () => {
		for (const value of ['0', '1000', '1.2345'])
			expect(codes({ ...cpi, cpi: value })).toEqual(['cpi RENT_BASIS_CPI']);
		expect(codes({ ...cpi, cpi: '999.99' })).toEqual([]);
	});

	it('lehnt einen Landesindex mit mehr als zwei Stellen ab, die nicht gespeichert würden (Fachreview 1524-2 V-9)', () => {
		expect(codes({ ...cpi, cpi: '106.875' })).toEqual(['cpi RENT_BASIS_CPI']);
		expect(codes({ ...cpi, cpi: '106.900' })).toEqual([]);
	});

	it('verlangt Stand, Monat und Basis des Landesindex zusammen', () => {
		expect(codes({ ...cpi, cpiMonth: null })).toEqual(['cpiMonth RENT_BASIS_CPI_MONTH_MISSING']);
		expect(codes({ ...cpi, cpi: '' })).toEqual(['cpi RENT_BASIS_CPI_MISSING']);
		expect(codes({ ...cpi, cpiBase: null })).toEqual(['cpiBase RENT_BASIS_CPI_BASE_MISSING']);
	});

	it('lehnt einen Monat ab, der kein Monat ist oder nach der letzten Mietzinsfestsetzung liegt', () => {
		for (const cpiMonth of ['2024-13-01', '2024-03-02', '03.2024'])
			expect(codes({ ...cpi, cpiMonth })).toEqual(['cpiMonth RENT_BASIS_CPI_MONTH_INVALID']);
		expect(codes({ ...cpi, cpiMonth: '2024-05-01' })).toEqual([
			'cpiMonth RENT_BASIS_CPI_MONTH_AFTER_FIXING'
		]);
		expect(codes({ ...cpi, cpiMonth: '2024-04-01' })).toEqual([]);
	});

	it('verlangt zu jedem Wert die letzte Mietzinsfestsetzung, nicht in der Zukunft', () => {
		expect(codes({ referenceRate: '1.75' })).toEqual(['rentFixedOn RENT_BASIS_FIXED_ON_MISSING']);
		expect(codes({ ...cpi, rentFixedOn: null })).toEqual([
			'rentFixedOn RENT_BASIS_FIXED_ON_MISSING'
		]);
		expect(codes({ rentFixedOn: '2026-12-05' })).toEqual([
			'rentFixedOn RENT_BASIS_FIXED_ON_FUTURE'
		]);
		expect(codes({ rentFixedOn: today })).toEqual([]);
	});

	it('lässt eine geleerte Mietzinsgrundlage mit den übrigen Werten des Mietvertrags zu', () => {
		const cleared = {
			referenceRate: null,
			cpi: null,
			cpiMonth: null,
			cpiBase: null,
			rentFixedOn: null
		};
		expect(() =>
			checkRentBasis(today, { ...cleared, baseRent: '950' } as typeof cleared, {
				...cpi,
				referenceRate: '1.75'
			})
		).not.toThrow();
	});
});
