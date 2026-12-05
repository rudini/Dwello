import { describe, expect, it } from 'bun:test';
import { renderHandoverPdf, type HandoverProtocol } from '../services/handover-pdf';
import { handoverRooms } from '../services/handover-rooms';
import { readPdf } from './helpers/pdf-text';

const protocol = (kind: HandoverProtocol['kind']): HandoverProtocol => ({
	kind,
	handoverDate: '2026-03-31',
	present: 'Nina Roth, Hans Muster',
	landlord: 'Verwaltung Muster AG',
	tenant: 'Nina Roth',
	apartment: { number: '1.01', address: 'Birkenweg 4, 3600 Thun' },
	contractStart: '2023-04-01',
	contractEnd: kind === 'move_out' ? '2026-03-31' : null,
	rooms: handoverRooms(2),
	entries: {
		'kitchen/floor': { condition: 'defect', note: 'Kratzer vor dem Herd', liability: kind === 'move_out' ? 'tenant' : undefined },
		'room-1/walls': { condition: 'defect', note: 'Vergilbte Wand', liability: kind === 'move_out' ? 'wear' : undefined },
		'balcony/railing': { condition: 'absent' }
	},
	meters: { electricity: '12345.6', water: '', heating: '' },
	keys: 3,
	remarks: 'Zwei Wohnungsschlüssel, ein Briefkastenschlüssel'
});
const textOf = async (p: HandoverProtocol, language: 'de' | 'fr' = 'de') => readPdf(await renderHandoverPdf(p, language)).flowing;

describe('PDF des Übergabeprotokolls', () => {
	it('nennt Parteien, Wohnung, Übergabetag und jeden Teil jedes Raums mit seinem Zustand', async () => {
		const text = await textOf(protocol('move_in'));
		for (const expected of ['Übergabeprotokoll Einzug', 'Vermieter', 'Verwaltung Muster AG', 'Mieter', 'Nina Roth', 'Wohnung 1.01, Birkenweg 4, 3600 Thun',
			'Vertragsbeginn', '01.04.2023', 'Übergabetag', '31.03.2026', 'Anwesend', 'Nina Roth, Hans Muster',
			'Eingang und Korridor', 'Zimmer 2', 'Ganze Wohnung', 'Briefkasten', 'in Ordnung', 'Mangel', 'Kratzer vor dem Herd', 'Geländer', 'nicht vorhanden'])
			expect(text).toContain(expected);
	});

	it('hält Zählerstände, Schlüssel und Bemerkungen fest, einen leeren Zähler als nicht abgelesen', async () => {
		const text = await textOf(protocol('move_in'));
		for (const expected of ['Zählerstände', 'Strom', '12345.6', 'Wasser', 'nicht abgelesen', 'Übergebene Schlüssel: 3', 'Weitere Bemerkungen', 'Zwei Wohnungsschlüssel'])
			expect(text).toContain(expected);
	});

	// Fachreview 1521-1 M-2: room for the tenant's objections before the signatures on paper
	it('lässt Platz für Bemerkungen des Mieters und für beide Unterschriften', async () => {
		const text = await textOf(protocol('move_in'));
		for (const expected of ['Bemerkungen des Mieters', 'bestätigen mit ihrer Unterschrift den festgehaltenen Zustand', 'Ort, Datum', 'Unterschrift Vermieter', 'Unterschrift Mieter'])
			expect(text).toContain(expected);
	});

	it('sagt beim Einzug, dass der Mieter spätere Mängel meldet, ohne Haftung', async () => {
		const text = await textOf(protocol('move_in'));
		expect(text).toContain('meldet der Mieter dem Vermieter, sobald er sie bemerkt');
		expect(text).not.toContain('Haftung');
		expect(text).not.toContain('267a');
	});

	// Fachreview 1521-1 M-1: the notice of Art. 267a OR without a day, the liability as the landlord's assessment
	it('meldet beim Auszug die Mängel, für die der Mieter haftet, nach Art. 267a OR', async () => {
		const text = await textOf(protocol('move_out'));
		for (const expected of ['Übergabeprotokoll Auszug', 'Vertragsende', 'Haftung', 'Mieter haftet', 'normale Abnützung', 'Vergilbte Wand',
			'Mit diesem Protokoll meldet der Vermieter dem Mieter die Mängel mit «Mieter haftet» (Art. 267a OR).', 'geben die Beurteilung des Vermieters wieder'])
			expect(text).toContain(expected);
		expect(text).not.toContain('sobald er sie bemerkt');
	});

	it('steht in der Sprache des Mieters', async () => {
		const text = await textOf(protocol('move_out'), 'fr');
		for (const expected of ['Procès-verbal de remise – sortie', 'Cuisine', 'à la charge du locataire', 'Signature du locataire']) expect(text).toContain(expected);
		expect(text).not.toContain('Küche');
	});

	// Fachreview 1521-2 V-8: keys are counted, not read off; without a count a line to fill in by hand
	it('lässt ohne Schlüsselzahl eine Linie zum Ausfüllen', async () => {
		const text = await textOf({ ...protocol('move_out'), keys: null });
		expect(text).toContain('Übergebene Schlüssel: ________');
		expect(text).not.toContain('Übergebene Schlüssel: nicht abgelesen');
	});
});
