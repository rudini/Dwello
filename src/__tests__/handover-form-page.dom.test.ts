import { describe, expect, it, vi } from 'vitest';
import type { SubmitFunction } from '@sveltejs/kit';
import { flushSync } from 'svelte';
import moveOut from '../../tests/contracts/handover-start.json';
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
