import { describe, it, expect, vi } from 'vitest';

// enhance as SvelteKit wires it: the test plays the server's answer to an action of the dialog
const actions = vi.hoisted(() => new Map<string, (input: { formData: FormData }) => unknown>());
vi.mock('$app/forms', () => ({
	enhance: (form: HTMLFormElement, submit: (input: { formData: FormData }) => unknown) => {
		actions.set(form.getAttribute('action')!, submit);
		return { destroy() {} };
	}
}));

import ContractDeposit from '../lib/contract-form/ContractDeposit.svelte';
import { get } from 'svelte/store';
import { toasts } from '$lib/stores';
import { byTestId, click, fireEvent, settle, show } from './helpers/dom';
import contract from '../../tests/contracts/contract.json';

const text = (testid: string) => byTestId(testid)?.textContent!.replace(/\s+/g, ' ').trim() ?? null;
const recorded = { ...contract.deposit, status: 'held' as const, statusOn: null };

function open(deposit: typeof recorded | null, error?: string) {
	show(ContractDeposit, { deposit, monthlyTotal: 950, name: 'Anna Keller', error } as never);
}

// the dialog sent as SvelteKit would: the fields it adds, then the server's answer
async function answer(action: string, type: 'success' | 'failure') {
	const formData = new FormData();
	const after = actions.get(action)!({ formData }) as (input: unknown) => Promise<void>;
	await after({ update: async () => {}, result: { type } });
	await settle();
	return formData;
}

// #1518: the Mietzinsdepot on the contract page (Code-Review 1518-1 C-4, coverage of the component)
describe('Mietzinsdepot beim Mietvertrag', () => {
	it('sagt, dass keines erfasst ist, und erfasst eines mit Stand «Hinterlegt»', async () => {
		open(null);
		expect(text('contract-deposit-empty')).toContain(
			'Für diesen Mietvertrag ist kein Mietzinsdepot erfasst.'
		);
		click('contract-deposit-button');
		fireEvent(byTestId<HTMLInputElement>('contract-deposit-amount-input')!, 'input', '2850');
		click('contract-deposit-confirm');
		const sent = await answer('?/deposit', 'success');

		expect(Object.fromEntries(sent)).toMatchObject({
			amount: '2850',
			status: 'held',
			statusOn: ''
		});
		expect(get(toasts).at(-1)?.message).toBe('Das Mietzinsdepot von Anna Keller ist gespeichert.');
	});

	it('warnt im Dialog über drei Monatszinsen und speichert trotzdem', () => {
		open(null);
		click('contract-deposit-button');
		fireEvent(byTestId<HTMLInputElement>('contract-deposit-amount-input')!, 'input', '3000');

		expect(text('contract-deposit-dialog-warning')).toContain('CHF 2’850.00');
		expect(text('contract-deposit-dialog-warning')).toContain(
			'Sie können das Mietzinsdepot trotzdem speichern.'
		);
	});

	it('sendet ohne Betrag nichts und sagt es am Feld', async () => {
		open(null);
		click('contract-deposit-button');
		const submitted = vi.fn();
		document.querySelector('form[action="?/deposit"]')!.addEventListener('submit', submitted);
		click('contract-deposit-confirm');
		await settle();

		expect(submitted).not.toHaveBeenCalled();
		expect(document.querySelector('[role=dialog]')!.textContent).toContain(
			'Geben Sie den Betrag des Mietzinsdepots ein'
		);
	});

	it('zeigt ein erfasstes mit Bank, Nummer, Einzahlung und Stand, ohne Warnung bis drei Monatszinse', () => {
		open({ ...recorded, amount: '2850.00' });

		expect(text('contract-deposit-amount')).toBe('CHF 2’850.00');
		expect(text('contract-deposit-bank')).toBe(recorded.bank);
		expect(text('contract-deposit-account')).toBe(recorded.account);
		expect(text('contract-deposit-paid-on')).toBe('15.03.2024');
		expect(text('contract-deposit-state')).toBe('Hinterlegt seit 15.03.2024');
		expect(byTestId('contract-deposit-warning')).toBeNull();
	});

	it('warnt beim erfassten über drei Monatszinsen', () => {
		open({ ...recorded, amount: '3000.00' });

		expect(text('contract-deposit-warning')).toContain('höchstens drei Monatszinse');
	});

	it('nimmt beim Bearbeiten die Angaben und den Tag nur seines Stands', () => {
		open({ ...recorded, status: 'released', statusOn: '2025-04-30' } as never);
		click('contract-deposit-button');

		expect(byTestId<HTMLInputElement>('contract-deposit-amount-input')!.value).toBe(
			recorded.amount
		);
		expect(byTestId<HTMLInputElement>('contract-deposit-status-on-input')!.value).toBe(
			'30.04.2025'
		);
		click('contract-deposit-status-release_requested');
		expect(byTestId<HTMLInputElement>('contract-deposit-status-on-input')!.value).toBe('');
	});

	it('zeigt die Ablehnung des Servers im Dialog', () => {
		open(recorded, 'Dieses Datum liegt vor dem Tag der Einzahlung. Prüfen Sie beide Daten.');
		click('contract-deposit-button');

		expect(document.querySelector('[role=dialog]')!.textContent).toContain(
			'Dieses Datum liegt vor dem Tag der Einzahlung.'
		);
	});

	it('entfernt es nach der Bestätigung', async () => {
		open(recorded);
		click('contract-deposit-remove');
		expect(document.querySelector('[role=dialog]')!.textContent).toContain(
			'Bei der Bank ändert sich nichts.'
		);
		await answer('?/removeDeposit', 'success');

		expect(get(toasts).at(-1)?.message).toBe('Das Mietzinsdepot von Anna Keller ist entfernt.');
	});
});
