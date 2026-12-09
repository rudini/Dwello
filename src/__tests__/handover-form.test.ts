import { describe, expect, it } from 'vitest';
import { handoverBody } from '$lib/server/handover';
import type { HandoverStart } from '../../backend/src/api/handover';
import moveOut from '../../tests/contracts/handover-start.json';

const start = moveOut as HandoverStart;
const moveIn: HandoverStart = { ...start, kind: 'move_in' };
const form = (fields: Record<string, string>) => {
	const data = new FormData();
	for (const [name, value] of Object.entries({ handoverDate: '2026-03-31', ...fields }))
		data.append(name, value);
	return data;
};

describe('Übergabeprotokoll aus dem Formular', () => {
	it('sendet nur die Teile, die nicht in Ordnung sind, mit Beschreibung und Haftung', () => {
		const { body, errors } = handoverBody(
			form({
				'state:kitchen/floor': 'defect',
				'note:kitchen/floor': ' Brandfleck ',
				'liability:kitchen/floor': 'tenant',
				'state:kitchen/dishwasher': 'absent',
				'state:room-1/walls': 'ok'
			}),
			start
		);
		expect(errors).toEqual({});
		expect(body.entries).toEqual([
			{
				room: 'kitchen',
				item: 'floor',
				condition: 'defect',
				note: 'Brandfleck',
				liability: 'tenant'
			},
			{ room: 'kitchen', item: 'dishwasher', condition: 'absent' }
		]);
	});

	it('übernimmt Übergabetag, Anwesende, Zählerstände, Schlüssel und Bemerkungen', () => {
		const { body } = handoverBody(
			form({
				present: 'Nina Roth',
				electricity: '12345.6',
				water: '',
				heating: '88',
				keys: '3',
				remarks: 'Briefkasten ohne Schild'
			}),
			moveIn
		);
		expect(body).toMatchObject({
			kind: 'move_in',
			handoverDate: '2026-03-31',
			present: 'Nina Roth',
			meters: { electricity: '12345.6', water: '', heating: '88' },
			keys: 3,
			remarks: 'Briefkasten ohne Schild'
		});
		expect(handoverBody(form({ keys: '' }), moveIn).body.keys).toBeNull();
	});

	// Fachreview 1521-1 M-1: a defect without a description is no notice
	it('verlangt zu jedem Mangel eine Beschreibung', () => {
		const { errors } = handoverBody(
			form({ 'state:kitchen/floor': 'defect', 'note:kitchen/floor': '  ' }),
			moveIn
		);
		expect(errors).toEqual({ 'note:kitchen/floor': 'Beschreiben Sie den Mangel.' });
	});

	it('verlangt beim Auszug zu jedem Mangel die Haftung, beim Einzug nicht', () => {
		const fields = { 'state:kitchen/floor': 'defect', 'note:kitchen/floor': 'Brandfleck' };
		expect(handoverBody(form(fields), start).errors).toEqual({
			'liability:kitchen/floor': 'Wählen Sie «Mieter haftet» oder «normale Abnützung».'
		});
		expect(handoverBody(form(fields), moveIn).errors).toEqual({});
		expect(handoverBody(form(fields), moveIn).body.entries[0]).not.toHaveProperty('liability');
	});

	it('verlangt einen gültigen Übergabetag', () => {
		expect(handoverBody(form({ handoverDate: '2026-02-30' }), moveIn).errors).toEqual({
			handoverDate: 'Geben Sie den Übergabetag als TT.MM.JJJJ ein.'
		});
	});

	// persona Marco 1521 P-1: a text field with a numeric keyboard; what is not a whole number is said at the field
	it('verlangt die Schlüssel als ganze Zahl', () => {
		for (const keys of ['drei', '-1', '2.5', '1000'])
			expect(handoverBody(form({ keys }), moveIn).errors).toEqual({
				keys: 'Geben Sie die Anzahl Schlüssel als ganze Zahl ein, zum Beispiel 3.'
			});
		expect(handoverBody(form({ keys: ' 3 ' }), moveIn).errors).toEqual({});
	});
});
