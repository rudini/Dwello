import { describe, expect, it } from 'vitest';
import HandoverFields from '../routes/handover/HandoverFields.svelte';
import type { HandoverStart } from '../../backend/src/api/handover';
import moveOut from '../../tests/contracts/handover-start.json';
import { byTestId, show } from './helpers/dom';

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
});
