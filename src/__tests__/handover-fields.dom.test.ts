import { describe, expect, it } from 'vitest';
import HandoverFields from '../routes/handover/HandoverFields.svelte';
import type { HandoverStart } from '../../backend/src/api/handover';
import moveOut from '../../tests/contracts/handover-start.json';
import { byTestId, show } from './helpers/dom';
import { m } from '$lib/paraglide/messages';

const fields = () => show(HandoverFields, { start: moveOut as HandoverStart, errors: {} });

describe('Felder des Übergabeprotokolls', () => {
	// persona Sven 1521 P-1: the same items repeat in every room; each choice names its room
	it('nennt bei jedem Teil den Raum', () => {
		fields();
		const group = byTestId('handover-kitchen-floor-state')!;
		expect(document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent).toBe(
			'Küche · Boden'
		);
	});

	// persona Dr. Weber 1521 P-1: the PDF is in the tenant's language, the free texts are not translated
	it('sagt, in welcher Sprache das PDF entsteht', () => {
		fields();
		expect(byTestId('handover-pdf-language')!.textContent).toContain(
			'Sprache des PDF: Französisch'
		);
	});

	// code review 1521-2 C-11: a count that is no whole number is said at the keys field
	it('zeigt den Fehler der Schlüsselzahl am Feld', () => {
		show(HandoverFields, {
			start: moveOut as HandoverStart,
			errors: { keys: 'Geben Sie die Anzahl Schlüssel als ganze Zahl ein, zum Beispiel 3.' }
		});
		expect(byTestId('handover-keys-input')!.getAttribute('aria-invalid')).toBe('true');
		expect(document.body.textContent).toContain(
			'Geben Sie die Anzahl Schlüssel als ganze Zahl ein, zum Beispiel 3.'
		);
	});

	// Fachreview 1521-2 V-10 (code review 1521-2 C-7): the toast as the fach-reviewer wrote it
	it('meldet das erstellte Protokoll mit dem Wortlaut des Fachreviews', () => {
		expect(m.handover_created_toast()).toBe(
			'Das Übergabeprotokoll ist erstellt und liegt unter «Dokumente» auf dieser Seite. Drucken Sie es zweimal aus und unterschreiben Sie beide Exemplare mit dem Mieter.'
		);
	});
});
