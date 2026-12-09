import { target } from '../screenplay/target';

// #1518: the Mietzinsdepot on the contract detail and its dialog
export const depositButton = target('Mietzinsdepot erfassen oder bearbeiten', (page) => page.getByTestId('contract-deposit-button'));
export const depositAmountInput = target('Betrag des Mietzinsdepots', (page) => page.getByTestId('contract-deposit-amount-input'));
export const depositBankInput = target('Bank des Mietzinsdepots', (page) => page.getByTestId('contract-deposit-bank-input'));
export const depositAccountInput = target('Konto- oder Depotnummer', (page) => page.getByTestId('contract-deposit-account-input'));
export const depositPaidOnInput = target('Einbezahlt am', (page) => page.getByTestId('contract-deposit-paid-on-input'));
export const depositStatusChoice = (label: string) =>
	target(`Stand «${label}»`, (page) => page.getByTestId('contract-deposit-status').getByText(label, { exact: true }));
export const depositStatusOnInput = target('Tag des Stands', (page) => page.getByTestId('contract-deposit-status-on-input'));
export const confirmDepositButton = target('Mietzinsdepot speichern', (page) => page.getByTestId('contract-deposit-confirm'));
export const depositAmount = target('Betrag des Mietzinsdepots', (page) => page.getByTestId('contract-deposit-amount'));
export const depositBank = target('Bank des Mietzinsdepots', (page) => page.getByTestId('contract-deposit-bank'));
export const depositAccount = target('Konto- oder Depotnummer', (page) => page.getByTestId('contract-deposit-account'));
export const depositState = target('Stand des Mietzinsdepots', (page) => page.getByTestId('contract-deposit-state'));
export const depositWarning = target('Warnung zum Höchstbetrag', (page) => page.getByTestId('contract-deposit-warning'));
export const depositEmpty = target('Kein Mietzinsdepot erfasst', (page) => page.getByTestId('contract-deposit-empty'));
export const depositDialogError = target('Meldung im Dialog «Mietzinsdepot»', (page) => page.getByRole('dialog').getByTestId('form-error'));
export const removeDepositButton = target('Mietzinsdepot entfernen', (page) => page.getByTestId('contract-deposit-remove'));
export const confirmRemoveDepositButton = target('Entfernen bestätigen', (page) => page.getByTestId('contract-deposit-remove-confirm'));
// in any language, for the axe and language checks
export const depositReleasedOption = target('Stand «Freigegeben»', (page) => page.getByTestId('contract-deposit-status-released'));
export const depositPaidOn = target('Einbezahlt am des Mietzinsdepots', (page) => page.getByTestId('contract-deposit-paid-on'));
// #1583: the dialog still waiting for its answer: open without a message; it closes once saved and the page's data
// reloaded, or shows the refusal (Gemini review #1584: a success message of an earlier save would end the wait early)
export const depositDialogWaiting = target('Dialog «Mietzinsdepot» ohne Antwort', (page) =>
	page.getByRole('dialog').filter({ has: page.getByTestId('contract-deposit-confirm') }).filter({ hasNot: page.getByTestId('form-error') })
);
