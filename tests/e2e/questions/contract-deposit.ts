import { question } from '../screenplay/actor';
import { Text, Value } from '../screenplay/questions';
import { depositPaidOn, depositStatusOnInput, depositAccount, depositAmount, depositBank, depositDialogError, depositEmpty, depositState, depositWarning } from '../targets/contract-deposit';

// #1518: what the contract detail shows of the Mietzinsdepot
export const shownDepositAmount = Text.of(depositAmount);
export const shownDepositBank = Text.of(depositBank);
export const shownDepositAccount = Text.of(depositAccount);
export const shownDepositState = Text.of(depositState);
export const depositWarningText = Text.of(depositWarning);
export const noDepositText = Text.of(depositEmpty);
export const depositDialogErrorText = Text.of(depositDialogError);
export const shownDepositPaidOn = Text.of(depositPaidOn);
export const typedDepositStatusOn = Value.of(depositStatusOnInput);
export const shownDepositBankAndAccount = question('the bank and number of the Mietzinsdepot', async (actor) =>
	Promise.all([actor.answer(shownDepositBank), actor.answer(shownDepositAccount)])
);
