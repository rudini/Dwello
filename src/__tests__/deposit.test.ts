import { describe, expect, it } from 'vitest';
import { exceededDepositLimit } from '$lib/contract-form/deposit-limit';

// #1518, Art. 257e Abs. 2 OR: bei Wohnräumen höchstens drei Monatszinse, gemessen am heutigen Monatlich total
// (Fachreview 1518-1)
describe('Höchstbetrag des Mietzinsdepots', () => {
	it('nennt die Grenze, wenn das Mietzinsdepot drei Monatszinse übersteigt', () => {
		expect(exceededDepositLimit(3000, 950)).toBe(2850);
	});

	it('lässt genau drei Monatszinse zu', () => {
		expect(exceededDepositLimit(2850, 950)).toBeNull();
	});

	it('rechnet auf den Rappen, ohne Rundungsfehler', () => {
		expect(exceededDepositLimit(2850.3, 950.1)).toBeNull();
		expect(exceededDepositLimit(2850.31, 950.1)).toBe(2850.3);
	});

	it('warnt ohne Monatlich total nicht', () => {
		expect(exceededDepositLimit(3000, 0)).toBeNull();
	});
});
