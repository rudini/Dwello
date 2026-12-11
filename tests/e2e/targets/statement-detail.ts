import { target } from '../screenplay/target';

export const statementStatus = target('Status der Abrechnung', (page) => page.getByTestId('statement-status'));
export const costBreakdown = target('Kostenaufstellung', (page) => page.getByTestId('statement-cost-breakdown'));
// #658: the table of the positions, a region that scrolls sideways when the table is wider than it
export const costTableRegion = target('Tabelle der Kostenaufstellung', (page) =>
	page.getByTestId('statement-cost-breakdown').getByRole('region').filter({ visible: true })
);
// A position as shown: a row of the table, or a card where the region is too narrow for the table (#658); the card's
// first value is the category
export const statementLineItem = (category: string) =>
	target(`Position «${category}» der Abrechnung`, (page) =>
		page
			.getByTestId('statement-line-item')
			.filter({ hasText: category })
			.or(page.getByTestId('statement-line-card').filter({ has: page.locator('dl > dd:first-of-type', { hasText: category }) }))
			.filter({ visible: true })
	);
// Values of a position: Kategorie, Schlüssel, Kosten Gebäude, Wohnungsanteil, Zeitanteil, Anteil, Betrag; a card lists
// them in this order, a row of the table has Kategorie and Schlüssel in its first cell (#1624)
const lineItemCell = (category: string, column: number, name: string) =>
	target(`${name} der Position «${category}»`, (page) => {
		const position = statementLineItem(category).locate(page);
		return position.locator('td').nth(column - 1).or(position.locator('dl > dd').nth(column));
	});
export const lineItemApartmentShare = (category: string) => lineItemCell(category, 3, 'Wohnungsanteil');
export const lineItemTimeShare = (category: string) => lineItemCell(category, 4, 'Zeitanteil');
export const lineItemShare = (category: string) => lineItemCell(category, 5, 'Anteil');
export const lineItemAmount = (category: string) => lineItemCell(category, 6, 'Betrag');
// The invoices of a position: in the table in the row below it, in a card below its values
export const lineItemInvoices = (category: string) =>
	target(`Rechnungen der Position «${category}»`, (page) => {
		const position = statementLineItem(category).locate(page);
		return position
			.locator('xpath=following-sibling::tr[1]')
			.getByTestId('statement-line-invoices')
			.or(position.getByTestId('statement-line-invoices'));
	});
export const lineItemInvoice = (category: string, description: string) =>
	target(`Rechnung «${description}» der Position «${category}»`, (page) =>
		lineItemInvoices(category).locate(page).getByTestId('statement-line-invoice').filter({ hasText: description })
	);
export const lineItemInvoiceLink = (category: string, description: string) =>
	target(`Link zur Rechnung «${description}» der Position «${category}»`, (page) =>
		lineItemInvoice(category, description).locate(page).getByTestId('statement-line-invoice-link')
	);
export const statementTenancy = target('Mietverhältnis in der Periode', (page) => page.getByTestId('statement-tenancy'));
export const statementTotalLabel = target('Bezeichnung der Summe der Kosten', (page) =>
	page.getByTestId('statement-total-costs-label')
);
export const statementLaterInvoices = target('Hinweis auf geänderte Rechnungen', (page) =>
	page.getByTestId('statement-later-invoices')
);
export const statementHeatingProfile = target('Heizprofil der Abrechnung', (page) =>
	page.getByTestId('statement-heating-profile')
);
export const sendStatementButton = target('Abrechnung versenden', (page) => page.getByTestId('statement-send-button'));
export const markPaidButton = target('Als bezahlt markieren', (page) => page.getByTestId('statement-mark-paid-button'));
export const confirmMarkPaidButton = target('Bezahlt bestätigen', (page) => page.getByTestId('statement-mark-paid-confirm'));
// #524: the PDF as sent, in the Verlauf, and the hint after a change it does not show
// #969: the PDF a statement sent before #449 had before a change
export const pdfBeforeChangeLink = target('PDF vor der Änderung herunterladen', (page) =>
	page.getByTestId('statement-history-pdf-before-change')
);
export const sentPdfLink = target('Versendetes PDF herunterladen', (page) => page.getByTestId('statement-history-sent-pdf'));
export const pdfChangedHint = target('Hinweis neues PDF', (page) => page.getByTestId('statement-pdf-changed'));
export const partialPaymentHint = target('Hilfe zum bezahlten Betrag', (page) => page.getByTestId('paid-amount-input-help'));
export const deleteStatementButton = target('Abrechnung löschen', (page) => page.getByTestId('statement-delete-button'));
export const confirmDeleteStatementButton = target('Löschen bestätigen', (page) =>
	page.getByTestId('statement-delete-confirm')
);
export const statementEditButton = target('Abrechnung bearbeiten', (page) => page.getByTestId('statement-edit-button'));
export const statementTenantLink = target('Mieter der Abrechnung', (page) => page.getByTestId('statement-tenant-link'));
export const statementApartmentLink = target('Wohnung der Abrechnung', (page) =>
	page.getByTestId('statement-apartment-link')
);
export const generatePdfButton = target('PDF erstellen', (page) => page.getByTestId('statement-generate-pdf-button'));
export const downloadPdfLink = target('PDF herunterladen', (page) => page.getByTestId('statement-pdf-download'));
export const sendDialog = target('Bestätigung des Versands', (page) => page.getByRole('dialog'));
export const confirmSendButton = target('Versand bestätigen', (page) => page.getByTestId('statement-send-confirm'));
export const letterInsteadLink = target('Stattdessen per Brief zustellen', (page) => page.getByTestId('send-by-letter-instead'));
export const deliverByLetterButton = target('Selbst per Brief zustellen', (page) => page.getByTestId('statement-send-by-letter'));
export const sendRecipient = target('Empfänger', (page) => page.getByTestId('send-recipient'));
export const sendPdfLink = target('PDF ansehen', (page) => page.getByTestId('send-pdf-view'));
export const sendRecalculateButton = target('Neu berechnen in der Bestätigung des Versands', (page) => page.getByTestId('send-recalculate'));
export const paidDateInput = target('Bezahlt am', (page) => page.getByTestId('paid-date-input'));
// #959: what the tenant paid, prefilled with the Saldo, and the rest a smaller amount leaves open
export const paidAmountInput = target('Bezahlter Betrag', (page) => page.getByTestId('paid-amount-input'));
export const paidRow = target('Bezahlt im Panel Zahlung', (page) => page.getByTestId('statement-paid'));
export const openRest = target('Offener Rest', (page) => page.getByTestId('statement-open-rest'));
export const statementHistory = target('Verlauf', (page) =>
	page.getByRole('heading', { name: 'Verlauf' }).locator('xpath=ancestor::*[.//dl][1]')
);
export const pdfRefusalBackLink = target('Weg aus der Fehlerseite', (page) => page.getByTestId('pdf-refusal-back'));
export const pdfRefusalMessage = target('Meldung statt des PDF', (page) => page.getByTestId('pdf-refusal-message'));
export const pdfLanguage = target('Sprache des PDFs', (page) => page.getByTestId('statement-pdf-language'));

export const resetPaymentButton = target('Zahlung zurücksetzen', (page) => page.getByTestId('statement-reset-payment-button'));
export const confirmResetPaymentButton = target('Zurücksetzen bestätigen', (page) =>
	page.getByTestId('statement-reset-payment-confirm')
);
export const resetPaymentDialog = target('Bestätigung des Zurücksetzens', (page) => page.getByRole('dialog'));

// #120: the correction of a sent statement
export const correctStatementButton = target('Abrechnung berichtigen', (page) => page.getByTestId('statement-correct-button'));
export const correctDialog = target('Bestätigung des Berichtigens', (page) => page.getByRole('dialog'));
export const confirmCorrectButton = target('Ersetzen bestätigen', (page) => page.getByTestId('statement-correct-confirm'));
export const createCorrectionButton = target('Berichtigte Abrechnung erstellen', (page) =>
	page.getByTestId('statement-create-correction-button')
);
export const replacesLink = target('Ersetzte Abrechnung', (page) => page.getByTestId('statement-replaces-link'));
// #932: what creating the berichtigte Abrechnung answers with: the new statement or the refusal
export const correctionAnswer = target('Berichtigte Abrechnung oder Fehlermeldung', (page) =>
	page.getByTestId('statement-replaces-link').or(page.getByTestId('form-error'))
);
export const replacedByLink = target('Berichtigte Abrechnung', (page) => page.getByTestId('statement-replaced-by-link'));
export const priorPayments = target('Bereits bezahlt', (page) => page.getByTestId('statement-prior-payments'));
export const statementBalance = target('Saldo der Abrechnung', (page) => page.getByTestId('statement-balance'));
export const replacedContractLink = target('Mietvertrag der ersetzten Abrechnung', (page) =>
	page.getByTestId('statement-replaced-contract-link')
);
export const paymentSummary = target('Zahlung der Abrechnung', (page) => page.getByTestId('statement-payment-summary'));
export const paymentDeadline = target('Zahlungsfrist der Abrechnung', (page) => page.getByTestId('statement-payment-deadline'));
// #686 O-6: the help text at a draft's Zahlungsfrist
export const paymentDeadlineHelp = target('Hilfetext zur Zahlungsfrist', (page) => page.getByTestId('statement-payment-deadline-help'));
export const reminderButton = target('Mahnung senden', (page) => page.getByTestId('statement-reminder-button'));
export const oldAddressWarning = target('Warnung vor der alten Adresse', (page) => page.getByTestId('statement-old-address'));
// #690: the Zahlteil lacks the Firmenadresse, with the way to the settings; and that way on the refusal page of the PDF
export const creditorWarning = target('Warnung vor der fehlenden Firmenadresse', (page) => page.getByTestId('statement-creditor-missing'));
export const creditorWarningSettingsLink = target('Zu den Einstellungen in der Warnung', (page) =>
	page.getByTestId('statement-creditor-missing-settings')
);
export const pdfRefusalSettingsLink = target('Zu den Einstellungen auf der Fehlerseite', (page) => page.getByTestId('pdf-refusal-settings'));

// #454 (persona Anna 454 P-1): «Abrechnung berichtigen» in the hint on what changed since
export const laterCorrectButton = target('Abrechnung berichtigen im Hinweis', (page) => page.getByTestId('statement-later-correct-button'));
// #454 (Fachreview 454-1 E-6): a sent statement left as it is, after the confirmation
export const declineCorrectionButton = target('Nicht berichtigen', (page) => page.getByTestId('statement-decline-correction-button'));
export const declineCorrectionDialog = target('Frage vor «Nicht berichtigen»', (page) => page.getByRole('dialog'));
export const confirmDeclineCorrectionButton = target('Nicht berichtigen bestätigen', (page) =>
	page.getByTestId('statement-decline-correction-confirm')
);
// #338: «Neu berechnen» and its confirmation
export const recalculateButton = target('Neu berechnen', (page) => page.getByTestId('statement-recalculate-button'));
export const recalculateDialog = target('Frage vor dem Neuberechnen', (page) => page.getByRole('dialog'));
// #534: «Erneut per Brief zustellen» and its confirmation; #968: the new PDF still to send and «Neues PDF als versendet markieren»
export const redeliverButton = target('Erneut per Brief zustellen', (page) => page.getByTestId('statement-redeliver-button'));
export const redeliverDialog = target('Bestätigung des erneuten Zustellens', (page) => page.getByRole('dialog'));
export const confirmRedeliverButton = target('Erneut zustellen bestätigen', (page) => page.getByTestId('statement-redeliver-confirm'));
export const newPdfToSend = target('Neues PDF noch zu versenden', (page) => page.getByTestId('statement-new-pdf-to-send'));
export const newPdfSentButton = target('Neues PDF als versendet markieren', (page) => page.getByTestId('statement-new-pdf-sent-button'));
export const confirmNewPdfSentButton = target('Neues PDF als versendet bestätigen', (page) => page.getByTestId('statement-new-pdf-sent-confirm'));
export const confirmRecalculateButton = target('Neu berechnen bestätigen', (page) => page.getByTestId('statement-recalculate-confirm'));

// #528: the hint on a Kategorie billed with different Verteilschlüssel, on the draft and in the «Neu berechnen» question
const splitKeysOn = {
	draft: ['Entwurf', 'statement-split-keys'],
	question: ['Frage vor dem Neuberechnen', 'statement-recalculate-split-keys'],
	preview: ['Vorschau', 'statement-preview-split-keys']
} as const;
export type SplitKeysPlace = keyof typeof splitKeysOn;
export const splitKeysHint = (place: SplitKeysPlace) =>
	target(`Hinweis auf verschiedene Verteilschlüssel (${splitKeysOn[place][0]})`, (page) => page.getByTestId(splitKeysOn[place][1]));
export const splitKeysLine = (place: SplitKeysPlace, description: string) =>
	target(`Position der Rechnung «${description}» im Hinweis auf verschiedene Verteilschlüssel`, (page) =>
		splitKeysHint(place).locate(page).getByTestId('split-keys-line').filter({ hasText: description })
	);
export const splitKeysInvoiceLink = (description: string) =>
	target(`Link zur Rechnung «${description}» im Hinweis auf verschiedene Verteilschlüssel`, (page) =>
		splitKeysHint('draft').locate(page).getByTestId('split-keys-invoice-link').filter({ hasText: description })
	);

// #403: the Übertrag from the previous statement, the confirmation of an early payment date, «Bereits bezahlt» of a
// correction
export const carryOverRow = target('Übertrag', (page) => page.getByTestId('statement-carry-over'));
export const earlyPaidDateWarning = target('Zahlungsdatum vor dem Abrechnungsdatum', (page) =>
	page.getByTestId('paid-date-early-warning')
);
export const confirmEarlyPaidDateButton = target('Trotzdem speichern', (page) =>
	page.getByTestId('statement-mark-paid-early-confirm')
);
export const correctPaidAmountInput = target('Bereits bezahlt', (page) => page.getByTestId('statement-correct-paid-amount'));
// #464: the Akonto the statement deducts
export const statementAdvancePaid = target('Akontobeiträge', (page) => page.getByTestId('statement-advance-paid'));
// #464 (F-4): the berichtigte Abrechnung deducts another Akonto than the statement it replaces
export const advanceDiffers = target('Hinweis zum anderen Akonto', (page) => page.getByTestId('statement-advance-differs'));
// #506 B: an Übertrag no statement counts any more, settled by hand
export const carrySettleButton = target('Übertrag als ausgeglichen markieren', (page) => page.getByTestId('statement-carry-settle'));
export const confirmCarrySettleButton = target('Ausgleich des Übertrags bestätigen', (page) =>
	page.getByTestId('statement-carry-settle-confirm')
);
// #1284: the note on an apartment that no longer exists from a day in the billed days
export const discontinuedNote = target('Hinweis aufgehobene Wohnung', (page) => page.getByTestId('statement-discontinued-note'));
export const sizeChangeNote = target('Hinweis neue Fläche', (page) => page.getByTestId('statement-size-change-note')); // #1301

// #1309 (persona Anna 1309 P-1): an invoice whose key cannot be calculated, named in the hint by its date
export const laterKeyInvoice = (date: string) =>
	target(`Rechnung vom ${date} im Hinweis auf Änderungen`, (page) => page.getByTestId('statement-later-key-invoice').filter({ hasText: date }).getByRole('link'));
