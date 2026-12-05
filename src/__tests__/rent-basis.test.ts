import { describe, expect, it } from 'vitest';
import { backendMessage } from '../lib/backend-error';
import contract from '../../tests/contracts/contract.json';
import {
	rentBasisBody,
	rentBasisValues,
	type RentBasisValues
} from '../lib/contract-form/rent-basis';
import { baseOf, keptMonth, preselectedBase } from '../lib/contract-form/cpi-base';
import { rentBasisShown } from '../lib/contract-form/rent-basis-shown';

const empty: RentBasisValues = {
	referenceRate: '',
	cpi: '',
	cpiMonth: '',
	cpiBase: '',
	rentFixedOn: ''
};

// #1524: the backend refuses at the field (backend/src/services/rent-basis.ts); Fachreview 1524-1 gives each text
describe('Ablehnungen der Mietzinsgrundlage', () => {
	it('sagen, was falsch ist und was zu tun ist', () => {
		const said = (code: string) => backendMessage({ code }, '');
		expect(said('RENT_BASIS_RATE_STEP')).toBe(
			'Seit 2008 gibt es den Referenzzinssatz nur in Viertelprozenten, zum Beispiel 1,5 oder 1,75. Prüfen Sie den Wert im Mietvertrag oder in der Mitteilung der letzten Mietzinsanpassung.'
		);
		expect(said('RENT_BASIS_RATE')).toBe(
			'Bitte geben Sie den Referenzzinssatz in Prozent von 0,01 bis 10 ein, zum Beispiel 1,75.'
		);
		expect(said('RENT_BASIS_CPI')).toBe(
			'Bitte geben Sie den Landesindex in Punkten ein, grösser als 0 und unter 1000, zum Beispiel 106,9.'
		);
		expect(said('RENT_BASIS_CPI_MONTH_MISSING')).toBe(
			'Zum Landesindex fehlt der Monat. Tragen Sie den Monat ein, zu dem der Stand gehört, zum Beispiel 03.2024, oder leeren Sie den Landesindex.'
		);
		expect(said('RENT_BASIS_CPI_MISSING')).toBe(
			'Zum Monat fehlt der Stand des Landesindex. Tragen Sie die Punkte ein, zum Beispiel 106,9, oder leeren Sie den Monat.'
		);
		expect(said('RENT_BASIS_CPI_BASE_MISSING')).toBe(
			'Zum Landesindex fehlt die Basis. Wählen Sie die Basis, die beim Landesindex steht, zum Beispiel Dezember 2020 = 100.'
		);
		expect(said('RENT_BASIS_CPI_MONTH_INVALID')).toBe(
			'Bitte geben Sie den Monat als MM.JJJJ ein, zum Beispiel 03.2024 für März 2024.'
		);
		expect(said('RENT_BASIS_CPI_MONTH_AFTER_FIXING')).toBe(
			'Der Monat des Landesindex liegt nach der letzten Mietzinsfestsetzung. Die Mietzinsgrundlage nennt einen früheren Stand: Prüfen Sie Monat und Datum.'
		);
		expect(said('RENT_BASIS_FIXED_ON_MISSING')).toBe(
			'Zur Mietzinsgrundlage fehlt das Datum der letzten Mietzinsfestsetzung. Tragen Sie den Vertragsbeginn ein oder den Tag, ab dem die letzte Anpassung gilt.'
		);
		expect(said('RENT_BASIS_FIXED_ON_FUTURE')).toBe(
			'Die letzte Mietzinsfestsetzung liegt in der Zukunft. Tragen Sie eine Mietzinsanpassung erst ein, wenn sie gilt.'
		);
	});
});

// #1532: vorbelegt ist die Basis, die im Monat des Landesindex galt
describe('Basis des Landesindex', () => {
	it('ist die neueste Basis vor dem Monat', () => {
		expect(baseOf('2015-06-01')).toBe('2010-12-01');
		expect(baseOf('2026-01-01')).toBe('2025-12-01');
		expect(baseOf('2025-12-01')).toBe('2020-12-01');
		expect(baseOf('1982-12-01')).toBe('');
	});

	it('überschreibt eine selbst gewählte Basis nicht (Fachreview 1524-2 V-8)', () => {
		expect(preselectedBase('', '', '2024-03-01')).toBe('2020-12-01');
		expect(preselectedBase('2015-06-01', '2010-12-01', '2024-03-01')).toBe('2020-12-01');
		expect(preselectedBase('2015-06-01', '2005-12-01', '2024-03-01')).toBe('2005-12-01');
		expect(preselectedBase('', '2005-12-01', '2024-03-01')).toBe('2005-12-01');
	});

	it('merkt sich nach einem ungültigen Monat den letzten gültigen (Copilot review of #1538)', () => {
		expect(keptMonth('2015-06-01', '2024-13-01')).toBe('2015-06-01');
		expect(keptMonth('2015-06-01', '')).toBe('2015-06-01');
		expect(keptMonth('2015-06-01', '2024-03-01')).toBe('2024-03-01');
	});

	it('belegt bei einem ungültigen Monat keine Basis vor (Persona Helga 1524 P-1)', () => {
		expect(preselectedBase('', '', 'Februar 2022')).toBe('');
		expect(preselectedBase('', '2020-12-01', '22-02-01')).toBe('2020-12-01');
		expect(preselectedBase('2022-02-01', '2020-12-01', '2022-13-01')).toBe('2020-12-01');
	});
});

describe('Mietzinsgrundlage im Formular', () => {
	// as GET /contracts/:id answers it (Review 1524-ui C-4)
	const { referenceRate, cpi, cpiMonth, cpiBase, rentFixedOn } = contract;
	const stored = { referenceRate, cpi, cpiMonth, cpiBase, rentFixedOn };

	it('zeigt die gespeicherten Werte wie eingetippt und sendet sie, wie das Backend sie liest', () => {
		const values = rentBasisValues(stored);
		expect(values).toEqual({
			referenceRate: '1.75',
			cpi: '106.9',
			cpiMonth: '03.2024',
			cpiBase: '2020-12-01',
			rentFixedOn: '2024-04-01'
		});
		expect(rentBasisBody({ ...values, referenceRate: '1,5', cpi: '107,1' })).toEqual({
			...stored,
			referenceRate: '1.5',
			cpi: '107.1'
		}); // a month the backend cannot read goes as typed: it says why at the field
		expect(rentBasisBody({ ...values, cpiMonth: '3.2024' }).cpiMonth).toBe('2024-03-01');
		expect(rentBasisBody({ ...values, cpiMonth: 'März 24' }).cpiMonth).toBe('März 24');
		expect(rentBasisBody({ ...values, cpiMonth: '03.2024.99' }).cpiMonth).toBe('03.2024.99'); // Copilot review of #1538
	});

	it('sendet eine Basis nur mit Stand oder Monat des Landesindex (Fachreview 1524-2 V-7)', () => {
		expect(
			rentBasisBody({ ...empty, cpiBase: '2020-12-01', rentFixedOn: '2024-04-01' }).cpiBase
		).toBeNull();
		expect(rentBasisBody({ ...empty, cpiMonth: '03.2024', cpiBase: '2020-12-01' }).cpiBase).toBe(
			'2020-12-01'
		);
	});

	it('sendet leere Werte als nicht erfasst', () => {
		const values = rentBasisValues({});
		expect(values).toEqual(empty);
		expect(rentBasisBody(values)).toEqual({
			referenceRate: null,
			cpi: null,
			cpiMonth: null,
			cpiBase: null,
			rentFixedOn: null
		});
	});
});

describe('Mietzinsgrundlage beim Mietvertrag', () => {
	it('nennt den Referenzzinssatz mit mindestens zwei und den Landesindex mit mindestens einer Stelle nach dem Punkt', () => {
		const shown = rentBasisShown({
			referenceRate: '1.5000',
			cpi: '100.00',
			cpiMonth: '2024-03-01',
			cpiBase: '2020-12-01',
			rentFixedOn: '2024-04-01'
		});
		expect(shown).toEqual({
			referenceRate: '1.50 %',
			cpi: '100.0 Punkte (März 2024, Basis Dezember 2020 = 100)',
			rentFixedOn: '01.04.2024'
		});
		expect(rentBasisShown({ referenceRate: '3.1250', cpi: '101.35' })?.referenceRate).toBe(
			'3.125 %'
		);
	});

	it('nennt einen fehlenden Wert «Nicht erfasst» und ohne jeden Wert keinen', () => {
		expect(rentBasisShown({ referenceRate: '1.7500', rentFixedOn: '2024-04-01' })?.cpi).toBe(
			'Nicht erfasst'
		);
		expect(rentBasisShown({})).toBeNull();
	});
});
