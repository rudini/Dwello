import { describe, expect, it, vi } from 'vitest';
import type { SubmitFunction } from '@sveltejs/kit';
import { flushSync } from 'svelte';
import moveOut from '../../tests/contracts/handover-start.json';
import moveIn from '../../tests/contracts/handover-start-move-in.json';
import type { HandoverStart } from '../../backend/src/api/handover';
import { byTestId, click, show } from './helpers/dom';

let submit: SubmitFunction;
vi.mock('$app/forms', () => ({
	enhance: (_form: HTMLFormElement, run: SubmitFunction) => {
		submit = run;
		return { destroy() {} };
	}
}));
const { default: HandoverForm } = await import('../routes/handover/HandoverForm.svelte');

const open = (
	start: HandoverStart = moveOut as HandoverStart,
	form: { errors?: Record<string, string> } | null = null
) => show(HandoverForm, { data: { contractId: 'c1', start }, form });
const after = async (result: unknown) => {
	const done = submit({} as never) as (opts: unknown) => Promise<void>;
	await done({ result, update: vi.fn() });
	flushSync();
};

describe('Formular des Übergabeprotokolls', () => {
	it('heisst nach Einzug oder Auszug und führt zurück zum Mietvertrag', () => {
		open();
		expect(document.querySelector('h1')!.textContent).toContain('Übergabeprotokoll Auszug');
		expect(document.querySelector('a[href="/contracts/c1"]')).not.toBeNull();
	});

	it('fragt bei einem Mangel nach Beschreibung und beim Auszug nach der Haftung', () => {
		open();
		click(byTestId('handover-kitchen-floor-state-defect')!);
		expect(byTestId('handover-kitchen-floor-note')).not.toBeNull();
		expect(byTestId('handover-kitchen-floor-liability')).not.toBeNull();
	});

	it('fragt beim Einzug nicht nach der Haftung', () => {
		open({ ...(moveOut as HandoverStart), kind: 'move_in' });
		click(byTestId('handover-kitchen-floor-state-defect')!);
		expect(byTestId('handover-kitchen-floor-note')).not.toBeNull();
		expect(byTestId('handover-kitchen-floor-liability')).toBeNull();
	});

	// #1523, Art. 256a Abs. 1 OR (Fachreview 1523-1)
	it('zeigt beim Einzug das Protokoll zum Auszug des Vormieters zum Herunterladen', () => {
		open(moveIn as HandoverStart);
		expect(byTestId('handover-previous')!.textContent).toBe(
			'Protokoll zum Auszug von Nina Roth, erstellt am 31.03.2026'
		);
		const link = byTestId('handover-previous-link')!;
		expect(link.getAttribute('href')).toBe('/documents/a0000001-0001-0001-0001-000000000009/pdf');
		expect(link.getAttribute('aria-label')).toBe(
			'PDF herunterladen: Protokoll zum Auszug von Nina Roth'
		);
		expect(document.body.textContent).toContain('Eine Kopie müssen Sie ihm nicht geben');
	});

	it('sagt beim Einzug ohne Protokoll des Vormieters, was zu zeigen ist', () => {
		open({ ...(moveIn as HandoverStart), previous: null });
		expect(byTestId('handover-previous')!.textContent).toBe(
			'Dwello hat kein Protokoll zum Auszug des Vormieters. Haben Sie eines auf Papier oder als Datei, zeigen Sie dieses.'
		);
		expect(byTestId('handover-previous-link')).toBeNull();
	});

	it('zeigt beim Auszug kein Protokoll eines Vormieters', () => {
		open();
		expect(byTestId('handover-previous')).toBeNull();
	});

	it('sagt, dass das Protokoll nicht erstellt wurde, wenn keine Antwort kam', async () => {
		open();
		await after({ type: 'error', error: new Error('500') });
		expect(byTestId('form-error')!.textContent).toContain(
			'Das Übergabeprotokoll wurde nicht erstellt'
		);
	});

	it('zeigt einen Fehler am Feld des Mangels', () => {
		open(moveOut as HandoverStart, {
			errors: { 'note:kitchen/floor': 'Beschreiben Sie den Mangel.' }
		});
		click(byTestId('handover-kitchen-floor-state-defect')!);
		expect(document.body.textContent).toContain('Beschreiben Sie den Mangel.');
	});
});
