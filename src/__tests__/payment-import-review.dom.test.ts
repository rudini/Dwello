import { describe, expect, it } from 'vitest';
import ImportReview from '../routes/statements/payment-import/ImportReview.svelte';
import { reasonText } from '../routes/statements/payment-import/reason-text';
import type { PaymentImportReview } from '../../backend/src/api/payment-import';
import contract from '../../tests/contracts/payment-import.json';
import { allByTestId, byTestId, fireEvent, show } from './helpers/dom';

const base = contract as PaymentImportReview;
const [proposal] = base.proposals;
const [credit] = base.unassigned;
const review = (changes: Partial<PaymentImportReview>): PaymentImportReview => ({
	...base,
	...changes
});
const shown = (changes: Partial<PaymentImportReview>) =>
	show(ImportReview, { review: review(changes), busy: false });
// amounts carry a no-break space after «CHF»
const plain = (value: string) => value.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const text = (testid: string) => plain(byTestId(testid)?.textContent ?? '');
const texts = (testid: string) => allByTestId(testid).map((element) => plain(element.textContent!));

// #1516, #1517: what «Bankauszug lesen» shows before anything is taken over
describe('Ergebnis eines Bankauszugs', () => {
	it('nennt eine Teilzahlung mit dem Rest, einen Vorschlag nach Name mit Auftraggeber und Mitteilung und eine frühe Buchung', () => {
		const byName = {
			...proposal,
			bankRef: 'B-2',
			byName: true,
			payer: 'Eva Frei',
			text: 'Nebenkosten 2024',
			early: true
		};
		shown({ proposals: [proposal, byName], unassigned: [] });
		const [part, named] = texts('payment-import-proposal');
		expect(part).toContain('offen bleiben CHF 342.90');
		expect(part).not.toContain('Auftraggeber');
		expect(named).toContain('Auftraggeber: Eva Frei');
		expect(named).toContain('Mitteilung: Nebenkosten 2024');
		expect(named).toContain('Betrag und Name passen');
		expect(named).toContain('Gebucht vor dem Abrechnungsdatum vom 20.02.2025');
		expect(byTestId('payment-import-empty')).toBeNull();
	});

	// fach-review 1517-2 V-13
	it('sagt ohne Vorschlag, ob unten Gutschriften zu entscheiden sind', () => {
		shown({ proposals: [] });
		expect(text('payment-import-empty')).toContain('Ordnen Sie die Gutschriften unten selbst zu');
		document.body.innerHTML = '';
		shown({ proposals: [], unassigned: [] });
		expect(text('payment-import-empty')).toContain('keine Zahlung, die Dwello übernehmen kann');
		expect(byTestId('payment-import-confirm-button')).toBeNull();
	});

	it('nennt nicht zugeordnete Gutschriften mit Auftraggeber, Mitteilung, Grund und der Wahl, auch den offenen Betrag einer Überzahlung', () => {
		const over = {
			...credit,
			key: 'B-3',
			amount: '500.00',
			payer: 'Eva Frei',
			text: 'Nebenkosten 2024',
			reason: {
				code: 'above_rest' as const,
				statementNumber: 'NK-2024-0001',
				tenant: 'Eva Frei',
				rest: '442.90',
				excess: '57.10'
			},
			options: [{ ...credit.options[0], kind: 'rest' as const, value: 'rest:s1', rest: '442.90' }]
		};
		shown({ unassigned: [credit, over], batch: true, ignored: 2 });
		expect(text('payment-import-unassigned')).toBe('2 Gutschriften nicht zugeordnet');
		const [, overpaid] = texts('payment-import-unassigned-credit');
		expect(overpaid).toContain('Auftraggeber: Eva Frei');
		expect(overpaid).toContain('CHF 57.10 zu viel');
		const choices = allByTestId('payment-import-assignment')[1] as HTMLSelectElement;
		expect([...choices.options].map((option) => plain(option.textContent!))).toEqual([
			'Später entscheiden',
			'Eva Frei, Abrechnung NK-2024-0001: offenen Betrag CHF 442.90 festhalten',
			'Ignorieren'
		]);
		expect(choices.name).toBe('choice:B-3');
		expect(byTestId('payment-import-batch')).not.toBeNull();
		expect(text('payment-import-ignored')).toBe('2 Gutschriften früher ignoriert');
	});

	it('nennt eine einzelne Gutschrift, eine früher ignorierte und die schon übernommenen Zahlungen', () => {
		const done = { ...proposal, amount: '100.00', bookingDate: '2025-03-10' };
		shown({ proposals: [], imported: [done], ignored: 1 });
		expect(text('payment-import-unassigned')).toBe('1 Gutschrift nicht zugeordnet');
		expect(text('payment-import-ignored')).toBe('1 Gutschrift früher ignoriert');
		expect(text('payment-import-imported')).toBe(
			'CHF 100.00 vom 10.03.2025 für Eva Frei, Abrechnung NK-2024-0001'
		);
	});
});

// fach-review 1517-1 V-3, 1517-2 V-11, V-12, 1517-3 V-15: each reason with the statement it points to
describe('Gründe einer nicht zugeordneten Gutschrift', () => {
	const of = {
		statementNumber: 'NK-2024-0001',
		tenant: 'Eva Frei',
		rest: '442.90',
		periodEnd: '2024-12-31'
	};
	it.each([
		['above_rest', 'CHF 57.10 zu viel'],
		['paid', 'NK-2024-0001'],
		['paid_in_file', 'in diesem Bankauszug schon bezahlt'],
		['paid_in_file_by_name', 'Ist es etwa die Miete'],
		['replaced', 'NK-2024-0001'],
		['not_open', 'NK-2024-0001'],
		['before_period_end', '31.12.2024'],
		['future', ''],
		['recorded', 'NK-2024-0001'],
		['twice_in_file', ''],
		['other_amount', 'offen CHF 442.90'],
		['several', ''],
		['none', ''],
		['unknown_reference', ''],
		['batch', '']
	] as const)('%s', (code, part) => {
		const reason = plain(reasonText({ code, ...of, excess: '57.10' }));
		expect(reason).toContain(part);
		expect(reason).not.toMatch(/[{}]/);
	});

	it('nennt bei einem anderen Betrag über dem offenen, wie viel mehr bezahlt ist', () => {
		expect(plain(reasonText({ code: 'other_amount', ...of, excess: '57.10' }))).toContain(
			'CHF 57.10 mehr'
		);
		expect(reasonText({ code: 'other_amount', ...of })).not.toContain('mehr');
	});
});

// #1590: each proposal can be left for later; the button names number and sum of what it records (fach-review 1590-1)
describe('Vorschläge übernehmen oder für später offen lassen', () => {
	const second = { ...proposal, bankRef: 'B-2', amount: '200.00' };
	const rest = {
		...credit,
		key: 'B-3',
		amount: '500.00',
		options: [{ ...credit.options[0], kind: 'rest' as const, value: 'rest:s1', rest: '442.90' }]
	};
	const button = () => text('payment-import-confirm-button');
	const choose = (testid: string, index: number, value: string) =>
		fireEvent(allByTestId(testid)[index] as HTMLSelectElement, 'change', value);

	it('bietet bei jedem Vorschlag «Übernehmen», vorgewählt, und «Später entscheiden» an', () => {
		shown({ proposals: [proposal, second], unassigned: [] });
		const choices = allByTestId('payment-import-proposal-choice') as HTMLSelectElement[];
		expect(choices.map((choice) => choice.name)).toEqual([
			`choice:${proposal.bankRef}`,
			'choice:B-2'
		]);
		expect(choices.map((choice) => choice.value)).toEqual(['take', 'take']);
		expect([...choices[0].options].map((option) => plain(option.textContent!))).toEqual([
			'Übernehmen',
			'Später entscheiden'
		]);
	});

	it('nennt auf der Schaltfläche Anzahl und Summe, in der Mehrzahl mit «insgesamt»', () => {
		shown({ proposals: [proposal], unassigned: [] });
		expect(button()).toBe('1 Zahlung über CHF 100.00 übernehmen');
		document.body.innerHTML = '';
		shown({ proposals: [proposal, second], unassigned: [] });
		expect(button()).toBe('2 Zahlungen über insgesamt CHF 300.00 übernehmen');
	});

	it('zählt einen Vorschlag für später nicht mit und nennt ohne Zahlung «Zahlungen übernehmen»', () => {
		shown({ proposals: [proposal, second], unassigned: [] });
		choose('payment-import-proposal-choice', 1, 'later');
		expect(button()).toBe('1 Zahlung über CHF 100.00 übernehmen');
		choose('payment-import-proposal-choice', 0, 'later');
		expect(button()).toBe('Zahlungen übernehmen');
	});

	it('zählt eine von Hand zugeordnete Gutschrift mit, bei einer Überzahlung mit dem offenen Betrag', () => {
		shown({ proposals: [proposal], unassigned: [credit, rest] });
		choose('payment-import-assignment', 0, credit.options[0].value);
		expect(button()).toBe('2 Zahlungen über insgesamt CHF 200.00 übernehmen');
		choose('payment-import-assignment', 1, 'rest:s1');
		expect(button()).toBe('3 Zahlungen über insgesamt CHF 642.90 übernehmen');
		choose('payment-import-assignment', 1, 'ignore');
		expect(button()).toBe('2 Zahlungen über insgesamt CHF 200.00 übernehmen');
	});

	it('sagt am Feld, dass die Abrechnung bei «Später entscheiden» offen bleibt', () => {
		shown({ proposals: [proposal], unassigned: [] });
		expect(text('payment-import-proposal')).toContain('schlägt sie beim nächsten Hochladen wieder vor');
	});
});
