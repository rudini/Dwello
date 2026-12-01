import type { Activity } from '../screenplay/actor';
import { Click, Enter, EnterDate, Navigate, Wait } from '../screenplay/interactions';
import { Value } from '../screenplay/questions';
import { statementStatus } from '../targets/statement-detail';
import { notesInput, paymentDeadlineInput, saveStatementButton } from '../targets/statement-edit';

export const openStatementEdit = (statementPath: string) => Navigate.to(`${statementPath}/edit`);

export const extendPaymentDeadline = (deadline: string, note: string): Activity => (actor) =>
	actor.attemptsTo(
		EnterDate.of(deadline).into(paymentDeadlineInput),
		Enter.theValue(note).into(notesInput),
		Click.on(saveStatementButton)
	);

// #1486: later than the deadline the page shows, so the change does not hang on today's date
export const extendPaymentDeadlineBy = (days: number): Activity => async (actor) => {
	const [day, month, year] = ((await actor.answer(Value.of(paymentDeadlineInput))) ?? '').split('.').map(Number);
	const deadline = new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
	await actor.attemptsTo(extendPaymentDeadline(deadline, ''));
};

export const clearPaymentDeadline: Activity = (actor) =>
	actor.attemptsTo(Enter.theValue('').into(paymentDeadlineInput), Click.on(saveStatementButton));

export const keepNote = (note: string): Activity => (actor) =>
	// done once the detail page is back: a next step that navigates would cut the redirect off (WebKit, main a3b5743)
	actor.attemptsTo(Enter.theValue(note).into(notesInput), Click.on(saveStatementButton), Wait.until(statementStatus));
