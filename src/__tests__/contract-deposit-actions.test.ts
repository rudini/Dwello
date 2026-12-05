import { describe, expect, it } from 'vitest';
import { runAction } from './helpers/action';
import { actions } from '../routes/contracts/[id]/+page.server';
import refused from '../../tests/contracts/contract-deposit-refused.json';

// #1518 (Code-Review 1518-1 C-4): the Mietzinsdepot of the dialog to the backend, its refusals in own words
describe('Mietzinsdepot speichern', () => {
	it('sendet den Betrag, wie das Backend ihn liest, und leere Angaben als null', async () => {
		const fields = {
			amount: "2'850.–",
			bank: ' ',
			account: '1100-1234.567',
			paidOn: '',
			status: 'released',
			statusOn: '2025-04-30'
		};
		const { calls, result } = runAction(actions.deposit, 'c1', 200, fields);

		expect(await result).toBeNull();
		expect(calls).toEqual([
			{
				method: 'PUT',
				url: 'http://localhost:3001/api/v1/contracts/c1/deposit',
				body: {
					amount: '2850',
					bank: null,
					account: '1100-1234.567',
					paidOn: null,
					status: 'released',
					statusOn: '2025-04-30'
				}
			}
		]);
	});

	it('sendet ohne Stand «Hinterlegt»', async () => {
		const { calls, result } = runAction(actions.deposit, 'c1', 200, { amount: '2850' });
		await result;

		expect(calls[0].body).toMatchObject({ status: 'held', statusOn: null });
	});

	// Fachreview 1518-1 V-4: the backend refuses a day before the payment, the dialog says it in its own words
	it('zeigt die Ablehnung eines Tages vor der Einzahlung in eigenen Worten', async () => {
		const { result } = runAction(actions.deposit, 'c1', 400, { amount: '2850' }, refused);

		expect(await result).toMatchObject({
			status: 400,
			data: {
				depositError: 'Dieses Datum liegt vor dem Tag der Einzahlung. Prüfen Sie beide Daten.'
			}
		});
	});

	it('zeigt eine Ablehnung ohne Code mit der eigenen Meldung, nie mit dem Text des Backends', async () => {
		const { result } = runAction(
			actions.deposit,
			'c1',
			422,
			{ amount: '-5' },
			{ error: 'Invalid request' }
		);

		expect(await result).toMatchObject({
			status: 422,
			data: {
				depositError: 'Beim Speichern ist ein Fehler aufgetreten. Versuchen Sie es später erneut.'
			}
		});
	});
});

describe('Mietzinsdepot entfernen', () => {
	it('entfernt es im Backend', async () => {
		const { calls, result } = runAction(actions.removeDeposit, 'c1', 200);

		expect(await result).toBeNull();
		expect(calls).toEqual([
			{
				method: 'DELETE',
				url: 'http://localhost:3001/api/v1/contracts/c1/deposit',
				body: undefined
			}
		]);
	});

	it('meldet ein misslungenes Entfernen im Dialog', async () => {
		const { result } = runAction(actions.removeDeposit, 'c1', 500);

		expect(await result).toMatchObject({
			status: 500,
			data: {
				depositRemoveError:
					'Beim Speichern ist ein Fehler aufgetreten. Versuchen Sie es später erneut.'
			}
		});
	});
});
