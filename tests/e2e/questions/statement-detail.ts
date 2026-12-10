import { throughUiOrApi } from '../screenplay/abilities';
import { type Question, question } from '../screenplay/actor';
import { Accessible, Attribute, Count, Gap, HiddenSideways, HoldsFocus, ScrollsSideways, Text, Value, ValueColumn, Visibility } from '../screenplay/questions';
import { successToast } from '../targets/form';
import {
	discontinuedNote,
	sizeChangeNote,
	type SplitKeysPlace,
	splitKeysHint,
	splitKeysLine,
	carryOverRow,
	advanceDiffers,
	costBreakdown,
	costTableRegion,
	statementAdvancePaid,
	correctDialog,
	declineCorrectionDialog,
	recalculateDialog,
	redeliverDialog,
	redeliverButton,
	newPdfToSend,
	declineCorrectionButton,
	laterCorrectButton,
	laterKeyInvoice,
	correctPaidAmountInput,
	earlyPaidDateWarning,
	paymentDeadline,
	paymentDeadlineHelp,
	paymentSummary,
	partialPaymentHint,
	pdfChangedHint,
	sentPdfLink,
	correctStatementButton,
	markPaidButton,
	priorPayments,
	reminderButton,
	replacesLink,
	resetPaymentButton,
	statementBalance,
	statementEditButton,
	deleteStatementButton,
	paidDateInput,
	pdfLanguage,
	pdfRefusalMessage,
	resetPaymentDialog,
	sendDialog,
	sendPdfLink,
	sendRecipient,
	statementHeatingProfile,
	statementHistory,
	lineItemAmount,
	lineItemApartmentShare,
	lineItemInvoice,
	lineItemInvoices,
	lineItemShare,
	lineItemTimeShare,
	statementLaterInvoices,
	statementTenancy,
	statementTotalLabel,
	statementStatus,
	oldAddressWarning,
	creditorWarning,
	confirmSendButton,
	letterInsteadLink,
	openRest,
	paidRow,
	pdfBeforeChangeLink,
	sendStatementButton
} from '../targets/statement-detail';
import { amountAfter } from './amounts';
import { STATEMENT } from '../tasks/statement-detail';

export const statusOfStatement = Text.of(statementStatus);
export const splitKeysText = (place: SplitKeysPlace) => Text.of(splitKeysHint(place));
export const splitKeysLineText = (place: SplitKeysPlace, description: string) => Text.of(splitKeysLine(place, description));
export const splitKeysLines = (description: string) => Count.of(splitKeysLine('draft', description));
export const splitKeysHints = (place: SplitKeysPlace) => Count.of(splitKeysHint(place));
/** The sentence the tab shows instead of a PDF the backend refused */
export const pdfRefusalText = Text.of(pdfRefusalMessage);
export const sendConfirmation = Text.of(sendDialog);
// fallback review of #1127: after the switch to the letter
export const sendConfirmationDescription = Accessible.descriptionOf(sendDialog);
export const focusInSendConfirmation = HoldsFocus.of(sendDialog);
export const sendButtonLabel = Text.of(sendStatementButton);
export const resetConfirmation = Text.of(resetPaymentDialog);
export const recipient = Text.of(sendRecipient);
export const pdfToView = Attribute.named('href').of(sendPdfLink);
export const deleteOffers = Count.of(deleteStatementButton);
export const history = Text.of(statementHistory);
// #1089: the dates of the Verlauf in one column, each on one line
export const historyDates = ValueColumn.of(statementHistory);
export const paidDateInvalid = Attribute.named('aria-invalid').of(paidDateInput);
export const paidDateProblem = Accessible.descriptionOf(paidDateInput);
export const heatingProfileOfStatement = Text.of(statementHeatingProfile);
export const tenancyOfStatement = Text.of(statementTenancy);
export const totalLabelOfStatement = Text.of(statementTotalLabel);
export const laterInvoicesHint = Text.of(statementLaterInvoices);
export const laterInvoicesHints = Count.of(statementLaterInvoices);
export const invoicesOfPosition = (category: string) => Text.of(lineItemInvoices(category));
export const invoiceOfPosition = (category: string, description: string) => Text.of(lineItemInvoice(category, description));

/** Wohnungsanteil, Zeitanteil and amount of a position as the page shows them */
export const sharesOfPosition = (category: string) =>
	question(`the shares of the position «${category}»`, async (actor) => ({
		apartment: await actor.answer(Text.of(lineItemApartmentShare(category))),
		time: await actor.answer(Text.of(lineItemTimeShare(category))),
		amount: await actor.answer(Text.of(lineItemAmount(category)))
	}));

// #685: the Anteil column as the page shows it («12.60 %»)
export const shareOfPosition = (category: string) => Text.of(lineItemShare(category));

type LineItem = { description: string; sharePercentage: string; tenantShare: string };

// «50 %», «50.00 %» → 50, «71.50 %» → 71.5 (0 to 2 decimals, #685); the text itself when it shows no share in that form
const percent = (text: string | null) => (text?.match(/^\d+(?:\.\d{1,2})? %$/) ? Number.parseFloat(text) : text);

/** The tenant's share of the heating costs and the amount it makes, in percent and francs: on the page, or in the
 * backend's statement */
export const heatingCostsOfTenant = throughUiOrApi<Question<{ share: unknown; amount: unknown }>>(
	question('the share of the heating costs on the statement', async (actor) => ({
		share: percent(await actor.answer(Text.of(lineItemShare('Heizung')))),
		amount: amountAfter('', await actor.answer(Text.of(lineItemAmount('Heizung'))))
	})),
	question('the share of the heating costs in the statement', (actor) => {
		const { lineItems } = actor.recall<{ lineItems: LineItem[] }>(STATEMENT);
		const heating = lineItems.find((item) => item.description === 'Heating')!;
		return { share: Number(heating.sharePercentage), amount: Number(heating.tenantShare) };
	})
);
export const languageOfPdf = Text.of(pdfLanguage);

// #120
export const correctConfirmation = Text.of(correctDialog);
// #546: what «Nicht berichtigen» costs the landlord
export const declineCorrectionQuestion = Text.of(declineCorrectionDialog);
export const recalculateQuestion = Text.of(recalculateDialog);
export const redeliverConfirmation = Text.of(redeliverDialog);
export const redeliverOffers = Count.of(redeliverButton);
export const newPdfStillToSend = Visibility.of(newPdfToSend);
export const replacedDone = Text.of(successToast);
export const deadlineShown = Count.of(paymentDeadline);
export const deadlineHelp = Text.of(paymentDeadlineHelp);
export const paymentText = Text.of(paymentSummary);
export const replacedStatementLink = Attribute.named('href').of(replacesLink);
export const priorPaymentsAmount = question('the amount already paid on the replaced statement', async (actor) =>
	amountAfter('', await actor.answer(Text.of(priorPayments)))
);
export const balanceAmount = question('the Saldo of the statement', async (actor) =>
	amountAfter('', await actor.answer(Text.of(statementBalance)))
);
/** The actions a replaced statement must no longer offer: mark paid, reset the payment, remind, edit, correct */
export const changeOffers = question('the offers to pay, remind, edit or correct', async (actor) =>
	[markPaidButton, resetPaymentButton, reminderButton, statementEditButton, correctStatementButton].reduce(
		async (sum, button) => (await sum) + (await actor.answer(Count.of(button))),
		Promise.resolve(0)
	)
);
export const oldAddressWarningText = Text.of(oldAddressWarning);
export const creditorWarningText = Text.of(creditorWarning);

// #403
export const carryOver = Text.of(carryOverRow);
export const earlyPaidDateQuestion = Text.of(earlyPaidDateWarning);
export const correctPaidAmount = Value.of(correctPaidAmountInput);
export const correctPaidAmountHelp = Accessible.descriptionOf(correctPaidAmountInput);
export const correctPaidAmountAsked = Count.of(correctPaidAmountInput);
export const resetOffers = Count.of(resetPaymentButton);
export const reminderOffers = Count.of(reminderButton);

// The page's usual spacing between the status line and the first panel, no empty items in between
export const gapAboveCostBreakdown = Gap.between(statementStatus, costBreakdown);

// #464: the Akonto the statement deducts, e.g. «− CHF 400.00»
export const advancePaidOfStatement = Text.of(statementAdvancePaid);
export const advanceDiffersText = Text.of(advanceDiffers);
export const sendConfirmLabel = Text.of(confirmSendButton);
export const letterInsteadOffers = Count.of(letterInsteadLink);

// #454 (Fachreview 454-1 E-6)
export const declineCorrectionOffered = Count.of(declineCorrectionButton);
export const correctionFromHintOffered = Count.of(laterCorrectButton); // #1309: not while a key cannot be calculated

// what «Als bezahlt markieren» says about a part paid (#523)
export const partialPaymentAdvice = Text.of(partialPaymentHint);

// #524: the hint after a change of a sent statement, on the loaded page; the link to the PDF as sent
export const pdfChangedAdvice = question('the hint on the new PDF', async (actor) => {
	await actor.answer(Text.of(paymentSummary));
	return actor.answer(Text.of(pdfChangedHint));
});
export const sentPdfHref = Attribute.named('href').of(sentPdfLink);

// #969: the PDF before the change, kept in the Verlauf
export const pdfBeforeChangeOffered = Visibility.of(pdfBeforeChangeLink);

// #959: the rest a part payment leaves open
export const openRestText = Text.of(openRest);
// #1591: a statement paid in full
export const paidRowText = Text.of(paidRow);

// #959: what Dwello confirms after recording a payment
export const paymentDone = Text.of(successToast);

export const discontinuedNoteText = Text.of(discontinuedNote);
export const sizeChangeNoteText = Text.of(sizeChangeNote); // #1301
export const laterKeyInvoiceText = (date: string) => Text.of(laterKeyInvoice(date)); // #1309
/** #658: how far the table of the positions scrolls sideways (null without a table shown); its sr-only caption does not count */
export const costTableScrollsBy = ScrollsSideways.by(costTableRegion);
/** #658: what the detail page's cost breakdown hides sideways; 0 when every column shows */
export const detailCostsHiddenSideways = HiddenSideways.within(costBreakdown);
