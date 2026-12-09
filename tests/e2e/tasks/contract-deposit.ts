import type { Activity } from '../screenplay/actor';
import { Click, Enter, EnterDate, Wait } from '../screenplay/interactions';
import {
	confirmDepositButton,
	confirmRemoveDepositButton,
	removeDepositButton,
	depositAccountInput,
	depositAmountInput,
	depositBankInput,
	depositDialogWaiting,
	depositButton,
	depositPaidOnInput,
	depositStatusChoice,
	depositStatusOnInput
} from '../targets/contract-deposit';

// #1518: the Mietzinsdepot recorded in its dialog on the contract detail
export const recordDeposit =
	(deposit: { amount: string; bank: string; account: string; paidOn: string }): Activity =>
	(actor) =>
		actor.attemptsTo(
			Click.on(depositButton),
			Enter.theValue(deposit.amount).into(depositAmountInput),
			Enter.theValue(deposit.bank).into(depositBankInput),
			Enter.theValue(deposit.account).into(depositAccountInput),
			EnterDate.of(deposit.paidOn).into(depositPaidOnInput),
			Click.on(confirmDepositButton)
		);

// its state with the day, «Freigabe beantragt» or «Freigegeben»; done once the app answered, so a next step that
// leaves the page does not race the reload after saving (#1583: WebKit)
export const recordDepositStatus =
	(status: string, isoDate: string): Activity =>
	(actor) =>
		actor.attemptsTo(
			Click.on(depositButton),
			Click.on(depositStatusChoice(status)),
			EnterDate.of(isoDate).into(depositStatusOnInput),
			Click.on(confirmDepositButton),
			Wait.untilGone(depositDialogWaiting)
		);

// one recorded by mistake, removed after the confirmation (Fachreview 1518-1 V-5)
export const removeDeposit: Activity = (actor) => actor.attemptsTo(Click.on(removeDepositButton), Click.on(confirmRemoveDepositButton));

// the dialog opened and another Stand chosen, not saved
export const chooseDepositStatus =
	(status: string): Activity =>
	(actor) =>
		actor.attemptsTo(Click.on(depositButton), Click.on(depositStatusChoice(status)));

// the dialog sent without an amount, or with a Stand but no day: the dialog's own checks
export const saveDepositWithoutAmount: Activity = (actor) => actor.attemptsTo(Click.on(depositButton), Click.on(confirmDepositButton));
export const saveDepositStatusWithoutDay =
	(status: string): Activity =>
	(actor) =>
		actor.attemptsTo(Click.on(depositButton), Click.on(depositStatusChoice(status)), Click.on(confirmDepositButton));
