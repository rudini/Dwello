import { describe, expect, it } from 'vitest';
import { depositErrors, depositStatusText, exceededDepositLimit } from '$lib/contract-form/deposit';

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

// #1518: der Stand mit seinem Tag, wie ihn die Seite des Mietvertrags zeigt
describe('Stand des Mietzinsdepots', () => {
	it('nennt bei «Hinterlegt» den Tag der Einzahlung, ohne ihn nur den Stand', () => {
		expect(depositStatusText({ status: 'held', statusOn: null, paidOn: '2024-03-15' })).toBe(
			'Hinterlegt seit 15.03.2024'
		);
		expect(depositStatusText({ status: 'held', statusOn: null, paidOn: null })).toBe('Hinterlegt');
	});

	it('nennt bei «Freigabe beantragt» und «Freigegeben» deren Tag', () => {
		expect(
			depositStatusText({
				status: 'release_requested',
				statusOn: '2025-04-30',
				paidOn: '2024-03-15'
			})
		).toBe('Freigabe beantragt am 30.04.2025');
		expect(depositStatusText({ status: 'released', statusOn: '2025-04-30', paidOn: null })).toBe(
			'Freigegeben am 30.04.2025'
		);
	});
});

// #1518: was der Dialog vor dem Senden am Feld sagt
describe('Prüfung im Dialog «Mietzinsdepot»', () => {
	it('verlangt einen Betrag in Franken über 0', () => {
		expect(depositErrors('', 'held', '').amount).toBe(
			'Geben Sie den Betrag des Mietzinsdepots ein, zum Beispiel 2850.'
		);
		expect(depositErrors('0', 'held', '').amount).not.toBe('');
		expect(depositErrors("2'850.–", 'held', '').amount).toBe('');
	});

	it('verlangt den Tag eines Stands ausser «Hinterlegt»', () => {
		expect(depositErrors('2850', 'held', '').statusOn).toBe('');
		expect(depositErrors('2850', 'released', '').statusOn).toBe(
			'Geben Sie das Datum ein, an dem die Bank das Mietzinsdepot herausgegeben hat.'
		);
		expect(depositErrors('2850', 'release_requested', '').statusOn).toBe(
			'Geben Sie das Datum ein, an dem die Freigabe beantragt wurde.'
		);
		expect(depositErrors('2850', 'released', '2025-04-30').statusOn).toBe('');
	});
});
