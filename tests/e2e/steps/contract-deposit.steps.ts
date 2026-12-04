import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures/test';
import { recordDeposit, recordDepositStatus, removeDeposit } from '../tasks/contract-deposit';
import {
	depositDialogErrorText,
	depositWarningText,
	noDepositText,
	shownDepositAccount,
	shownDepositAmount,
	shownDepositBank,
	shownDepositState
} from '../questions/contract-deposit';

const { Given, When, Then } = createBdd(test);

// #1518: the Mietzinsdepot of a rental contract
Given(
	'der Mietvertrag von {string} hat ein Mietzinsdepot von {string} Franken',
	async ({ seed }, tenant: string, amount: string) => {
		await seed.deposit(tenant, amount);
	}
);

When(
	'der Liegenschaftsverwalter ein Mietzinsdepot von {string} Franken bei der {string} mit der Nummer {string} erfasst, einbezahlt am {string}',
	async ({ verwalter }, amount: string, bank: string, account: string, paidOn: string) => {
		await verwalter.attemptsTo(recordDeposit({ amount, bank, account, paidOn }));
	}
);

Given(
	'der Mietvertrag von {string} hat ein Mietzinsdepot von {string} Franken, einbezahlt am {string}',
	async ({ seed }, tenant: string, amount: string, paidOn: string) => {
		await seed.deposit(tenant, amount, { paidOn });
	}
);

When('der Liegenschaftsverwalter das Mietzinsdepot entfernt', async ({ verwalter }) => {
	await verwalter.attemptsTo(removeDeposit);
});

When(
	'der Liegenschaftsverwalter beim Mietzinsdepot den Stand {string} am {string} festhält',
	async ({ verwalter }, status: string, date: string) => {
		await verwalter.attemptsTo(recordDepositStatus(status, date));
	}
);

Then('zeigt das Mietzinsdepot den Betrag {string}', async ({ verwalter }, amount: string) => {
	await verwalter.sees(shownDepositAmount).toBe(amount);
});

Then(
	'zeigt das Mietzinsdepot die Bank {string} und die Nummer {string}',
	async ({ verwalter }, bank: string, account: string) => {
		await verwalter.sees(shownDepositBank).toBe(bank);
		await verwalter.sees(shownDepositAccount).toBe(account);
	}
);

Then('zeigt das Mietzinsdepot den Stand {string}', async ({ verwalter }, state: string) => {
	await verwalter.sees(shownDepositState).toBe(state);
});

Then('warnt das Mietzinsdepot {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(depositWarningText).toContain(text);
});

Then('warnt das Mietzinsdepot nicht vor dem Höchstbetrag', async ({ verwalter }) => {
	await verwalter.sees(depositWarningText).toBeNull();
});

Then('sagt das Mietzinsdepot {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(noDepositText).toContain(text);
});

// a refusal of the server, in the dialog
Then('meldet das Mietzinsdepot {string}', async ({ verwalter }, message: string) => {
	await verwalter.sees(depositDialogErrorText).toContain(message);
});
