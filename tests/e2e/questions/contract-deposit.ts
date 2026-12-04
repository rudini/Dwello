import { Text } from '../screenplay/questions';
import { depositAccount, depositAmount, depositBank, depositDialogError, depositEmpty, depositState, depositWarning } from '../targets/contract-deposit';

// #1518: what the contract detail shows of the Mietzinsdepot
export const shownDepositAmount = Text.of(depositAmount);
export const shownDepositBank = Text.of(depositBank);
export const shownDepositAccount = Text.of(depositAccount);
export const shownDepositState = Text.of(depositState);
export const depositWarningText = Text.of(depositWarning);
export const noDepositText = Text.of(depositEmpty);
export const depositDialogErrorText = Text.of(depositDialogError);
