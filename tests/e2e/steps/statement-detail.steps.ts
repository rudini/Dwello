import { createBdd, type DataTable } from 'playwright-bdd';
import { test } from '../fixtures/test';
import { francs } from '../questions/amounts';
import { downloadedFileHeader, downloadedFileName, downloadedPaymentPartText, downloadedPdfText, downloadedPdfTextOutsidePaymentPart, downloadedPdfTitle } from '../questions/download';
import {
	balanceAmount,
	changeOffers,
	gapAboveCostBreakdown,
	correctConfirmation,
	deadlineShown,
	deadlineHelp,
	paymentText,
	replacedDone,
	priorPaymentsAmount,
	replacedStatementLink,
	deleteOffers,
	heatingCostsOfTenant,
	heatingProfileOfStatement,
	history,
	invoiceOfPosition,
	invoicesOfPosition,
	laterInvoicesHint,
	laterInvoicesHints,
	correctionFromHintOffered,
	laterKeyInvoiceText,
	declineCorrectionOffered,
	declineCorrectionQuestion,
	languageOfPdf,
	carryOver,
	correctPaidAmount,
	correctPaidAmountAsked,
	correctPaidAmountHelp,
	earlyPaidDateQuestion,
	paidDateInvalid,
	paidDateProblem,
	resetOffers,
	reminderOffers,
	pdfRefusalText,
	pdfToView,
	recipient,
	resetConfirmation,
	sendConfirmation,
	shareOfPosition,
	sharesOfPosition,
	statusOfStatement,
	tenancyOfStatement,
	totalLabelOfStatement,
	oldAddressWarningText,
	creditorWarningText,
	advancePaidOfStatement,
	advanceDiffersText,
	partialPaymentAdvice,
	pdfChangedAdvice,
	openRestText,
	paidRowText,
	paymentDone,
	pdfBeforeChangeOffered,
	sentPdfHref,
	splitKeysLineText,
	splitKeysLines,
	splitKeysHints,
	recalculateQuestion,
	splitKeysText,
	redeliverConfirmation,
	redeliverOffers,
	newPdfStillToSend,
	discontinuedNoteText,
	sizeChangeNoteText,
	detailCostsHiddenSideways,
	costTableScrollsBy
} from '../questions/statement-detail';
import {
	downloadedFileNameByNumber,
	listedStatementNumber,
	listedStatementsOfYear,
	pageAddressInApp,
	statementListEmpty,
	statementPath
} from '../questions/statements';
import { openStatementList, searchStatements } from '../tasks/statements';
import {
	confirmEarlyPaidDate,
	correctStatement,
	correctStatementPaid,
	recalculateDraft,
	recalculateFromSending,
	declineCorrection,
	startDecliningCorrection,
	createCorrection,
	openCorrectConfirmation,
	openCorrectionFromHint,
	openCorrection,
	openReplacedContract,
	openReplacedStatement,
	deleteStatement,
	goBackAfterDelete,
	downloadStatementPdf,
	requestStatementPdf,
	leavePdfRefusal,
	settingsFromCreditorWarning,
	settingsFromPdfRefusal,
	editStatementFromDetail,
	generateStatementPdf,
	markStatementPaid,
	markStatementPaidOn,
	startMarkingPaid,
	downloadPdfBeforeChange,
	recordPayment,
	downloadSentPdf,
	openResetPaymentConfirmation,
	confirmResetPayment,
	openSendConfirmation,
	openStatementApartment,
	openInvoiceOfPosition,
	openStatementDetail,
	openStatementTenant,
	resetPayment,
	sendStatement,
	confirmSending,
	settleCarryOver,
	askToRecalculate,
	openSplitKeysInvoice,
	askToRedeliver,
	redeliverByLetter,
	markNewPdfSent,
	stayAtMoreActions,
	editLaterKeyInvoice,
	tryToGenerateStatementPdf
} from '../tasks/statement-detail';
import { focusedText } from '../questions/app-frame';
import { inDays, swissDate } from '../fixtures/dates';
import { escapeRegExp } from '../questions/pattern';
import { auditEntryDay } from '../questions/audit-log';

const { Given, When, Then } = createBdd(test);

// The day a statement sent in the scenario is dated, as the page prints it
const sendingDay = () => inDays(0).split('-').reverse().join('.');

Given('das Heizprofil {string} verteilt die Heizkosten so:', async ({ seed }, title: string, table: DataTable) => {
	await seed.heatingProfile(title, table.hashes().map((row) => Number(row.Anteil)));
});

Given('das Heizprofil {string} heisst danach {string}', async ({ seed }, title: string, newTitle: string) => {
	await seed.renameHeatingProfile(title, newTitle);
});

Given('das Heizprofil {string} verteilt die Heizkosten danach so:', async ({ seed }, title: string, table: DataTable) => {
	await seed.changeHeatingProfile(title, table.hashes().map((row) => Number(row.Anteil)));
});

Given(
	'im Gebäude {string} gibt es eine Heizkostenrechnung über {string} Franken für {int}',
	async ({ seed }, building: string, amount: string, year: number) => {
		await seed.heatingInvoice(building, amount, year);
	}
);

Given(
	'im Gebäude {string} gibt es eine Rechnung der Kategorie {string} über {string} Franken vom {string} für die Zeit vom {string} bis {string}',
	async ({ seed }, building: string, category: string, amount: string, date: string, from: string, to: string) => {
		await seed.invoiceOn(building, category, amount, date, [from, to]);
	}
);

Given(
	'im Gebäude {string} gibt es eine Rechnung der Kategorie {string} über {string} Franken vom {string}',
	async ({ seed }, building: string, category: string, amount: string, date: string) => {
		await seed.invoiceOn(building, category, amount, date);
	}
);

Given(
	'im Gebäude {string} gibt es (danach )eine Rechnung der Kategorie {string} über {string} Franken vom {string} nach dem Verteilschlüssel {string}',
	async ({ seed }, building: string, category: string, amount: string, date: string, key: string) => {
		await seed.invoiceOnByKey(building, category, amount, date, key);
	}
);

Given(
	'für {string} im Gebäude {string} gibt es die Nebenkostenabrechnung {int} mit dem Heizprofil {string}',
	async ({ seed }, tenant: string, building: string, year: number, profile: string) => {
		await seed.statement(tenant, building, year, profile);
	}
);

Given('die Abrechnung {int} von {string} ist versendet', async ({ seed }, year: number, tenant: string) => {
	await seed.sendStatement(tenant, year);
});

Given(
	'der Liegenschaftsverwalter ist auf der Detailseite der Abrechnung {int} von {string}',
	async ({ verwalter, seed }, year: number, tenant: string) => {
		await verwalter.attemptsTo(openStatementDetail(statementPath(seed, tenant, year)));
	}
);

When('der Liegenschaftsverwalter die Abrechnung versendet', async ({ verwalter }) => {
	await verwalter.attemptsTo(sendStatement);
});

When('der Liegenschaftsverwalter die Abrechnung als versendet markieren will', async ({ verwalter }) => {
	await verwalter.attemptsTo(openSendConfirmation);
});

Then(
	'nennt die Bestätigung den Empfänger {string} mit dem Korrespondenzkanal {string}',
	async ({ verwalter, names }, tenant: string, channel: string) => {
		await verwalter.sees(recipient).toContain(names.get(tenant) ?? tenant);
		await verwalter.sees(recipient).toContain(channel);
	}
);

Then('nennt die Bestätigung die Korrespondenzadresse {string}', async ({ verwalter }, address: string) => {
	await verwalter.sees(recipient).toContain(address);
});

// #449, persona Helga P-1 (Entscheid): first marked on the day of delivery, then printed from «Dokumente»
Then('sagt die Bestätigung vor dem Versand {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(sendConfirmation).toContain(text);
});

Then('sagt die Bestätigung, dass Dwello die Abrechnung nicht selbst verschickt', async ({ verwalter }) => {
	await verwalter.sees(sendConfirmation).toContain('Dwello verschickt die Abrechnung nicht selbst');
});

Then('bietet die Bestätigung das PDF der Abrechnung zum Ansehen an', async ({ verwalter }) => {
	await verwalter.sees(pdfToView).toMatch(/\/pdf\?ansehen$/);
});

When('der Liegenschaftsverwalter die Abrechnung als bezahlt markiert', async ({ verwalter }) => {
	await verwalter.attemptsTo(markStatementPaid);
});

When('der Liegenschaftsverwalter eine Zahlung von {string} Franken festhält', async ({ verwalter }, amount: string) => {
	await verwalter.attemptsTo(recordPayment(amount));
});

Then('bestätigt Dwello die Zahlung mit {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(paymentDone).toContain(text);
});

// #1591: «Bezahlt: CHF …» with the day, for a statement paid in full
Then('nennt das Panel Zahlung {string} von vor {int} Tagen', async ({ verwalter }, text: string, days: number) => {
	await verwalter.sees(paidRowText).toMatch(new RegExp(`${escapeRegExp(text)}\\s*${escapeRegExp(swissDate(inDays(-days)))}`));
});

Then('nennt der Verlauf die Zahlung über {string} aus dem Bankauszug von vor {int} Tagen', async ({ verwalter }, amount: string, days: number) => {
	await verwalter.sees(history).toMatch(new RegExp(`Zahlung über ${escapeRegExp(amount)}, aus Bankauszug\\s*${escapeRegExp(swissDate(inDays(-days)))}`));
});

Then('nennt das Panel Zahlung {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(openRestText).toBe(text);
});

When('der Liegenschaftsverwalter die Abrechnung als bezahlt markieren will', async ({ verwalter }) => {
	await verwalter.attemptsTo(startMarkingPaid);
});

Then('sagt die Frage «Als bezahlt markieren» {string}', async ({ verwalter }, advice: string) => {
	await verwalter.sees(partialPaymentAdvice).toBe(advice);
});

When('der Liegenschaftsverwalter die Abrechnung als am {string} bezahlt markiert', async ({ verwalter }, date: string) => {
	await verwalter.attemptsTo(markStatementPaidOn(date));
});

Then('meldet Dwello bei «Bezahlt am» {string}', async ({ verwalter }, message: string) => {
	await verwalter.sees(paidDateInvalid).toBe('true');
	await verwalter.sees(paidDateProblem).toMatch(new RegExp(escapeRegExp(message)));
});

When('der Liegenschaftsverwalter die Abrechnung löscht', async ({ verwalter }) => {
	await verwalter.attemptsTo(deleteStatement);
});

When('der Liegenschaftsverwalter nach dem Löschen im Browser zurückgeht', async ({ verwalter }) => {
	await verwalter.attemptsTo(goBackAfterDelete);
});

Then('bietet die Detailseite das Löschen der Abrechnung nicht an', async ({ verwalter }) => {
	await verwalter.sees(deleteOffers).toBe(0);
});

When('der Liegenschaftsverwalter die Abrechnung bearbeiten will', async ({ verwalter }) => {
	await verwalter.attemptsTo(editStatementFromDetail);
});

When('der Liegenschaftsverwalter den Mieter der Abrechnung öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openStatementTenant);
});

When('der Liegenschaftsverwalter die Wohnung der Abrechnung öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openStatementApartment);
});

Then(
	'trägt {string} {float} % der Heizkosten, also {string}',
	async ({ verwalter }, _tenant: string, share: number, amount: string) => {
		await verwalter.sees(heatingCostsOfTenant).toEqual({ share, amount: francs(amount) });
	}
);

Then('sagt die Zahlung der Abrechnung {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(paymentText).toBe(text);
});

Then('hat die Abrechnung den Status {string}', async ({ verwalter }, status: string) => {
	await verwalter.sees(statusOfStatement).toBe(status);
});

Then(
	'ist der Liegenschaftsverwalter auf der Bearbeitungsseite der Abrechnung {int} von {string}',
	async ({ verwalter, seed }, year: number, tenant: string) => {
		await verwalter.sees(pageAddressInApp).toBe(`${statementPath(seed, tenant, year)}/edit`);
	}
);

When('der Liegenschaftsverwalter das PDF der Abrechnung erstellt', async ({ verwalter }) => {
	await verwalter.attemptsTo(generateStatementPdf);
});

When('der Liegenschaftsverwalter das PDF der Abrechnung zu erstellen versucht', async ({ verwalter }) => {
	await verwalter.attemptsTo(tryToGenerateStatementPdf);
});

When('der Liegenschaftsverwalter das PDF der Abrechnung herunterlädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(downloadStatementPdf);
});

Then('erhält der Liegenschaftsverwalter die Abrechnung als PDF', async ({ verwalter }) => {
	await verwalter.sees(downloadedFileName).toMatch(/\.pdf$/);
	await verwalter.sees(downloadedFileHeader).toBe('%PDF-');
});

Then('heisst die Datei wie die Abrechnungsnummer, mit der Endung {string}', async ({ verwalter }, ending: string) => {
	await verwalter.sees(downloadedFileNameByNumber).toBe(`<Nummer>${ending}`);
});

Then('endet die Abrechnungsnummer von {string} auf {string}', async ({ verwalter, names }, tenant: string, ending: string) => {
	await verwalter.sees(listedStatementNumber(names.get(tenant) ?? tenant)).toMatch(new RegExp(`${ending}$`));
});

// from any page: the list of statements, searched for the tenant
Then(
	/^findet die Abrechnungsliste (keine|die) Abrechnung (\d+) von "([^"]*)"$/,
	async ({ verwalter, names }, which: string, year: string, tenant: string) => {
		const name = names.get(tenant) ?? tenant;
		await verwalter.attemptsTo(openStatementList, searchStatements(name));
		await verwalter.sees(listedStatementsOfYear(name, Number(year))).toBe(which === 'die' ? 1 : 0);
	}
);

Then(
	'die Abrechnung {int} von {string} ist nicht mehr auffindbar',
	async ({ verwalter, names }, year: number, tenant: string) => {
		const name = names.get(tenant) ?? tenant;
		await verwalter.attemptsTo(searchStatements(name));
		await verwalter.sees(statementListEmpty).toBe(true);
		await verwalter.sees(listedStatementsOfYear(name, year)).toBe(0);
	}
);

Then('trägt das PDF den Titel {string}', async ({ verwalter }, title: string) => {
	await verwalter.sees(downloadedPdfTitle).toContain(title);
});

Given('im Gebäude {string} war am {string} Heizöl für {string} Franken im Tank', async ({ seed }, building: string, date: string, amount: string) => {
	await seed.fuelStock(building, date, amount);
});

Then('steht im PDF {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(downloadedPdfText).toContain(text);
});

Then('steht im Zahlteil des PDF {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(downloadedPaymentPartText).toContain(text);
});

Then('steht im Zahlteil des PDF nicht {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(downloadedPaymentPartText).not.toContain(text);
});

Then('steht im PDF ausserhalb des Zahlteils nicht {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(downloadedPdfTextOutsidePaymentPart).not.toContain(text);
});

Then('steht im PDF nicht {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(downloadedPdfText).not.toContain(text);
});

Then('nennt die Abrechnung das Heizprofil {string}', async ({ verwalter, names }, profile: string) => {
	await verwalter.sees(heatingProfileOfStatement).toContain(names.get(profile)!);
});

Then('nennt die Abrechnung kein Heizprofil', async ({ verwalter }) => {
	await verwalter.sees(heatingProfileOfStatement).toBeNull();
});

Then(
	'nennt die Abrechnung das Heizprofil {string} als nicht angewendet: {string}',
	async ({ verwalter, names }, profile: string, reason: string) => {
		await verwalter.sees(heatingProfileOfStatement).toContain(`${names.get(profile)} (nicht angewendet: ${reason})`);
	}
);

When('der Liegenschaftsverwalter das PDF der Abrechnung anfordert', async ({ verwalter }) => {
	await verwalter.attemptsTo(requestStatementPdf);
});

for (const step of ['der Liegenschaftsverwalter von dort zu den Nebenkostenabrechnungen zurückkehrt', 'der Liegenschaftsverwalter die Fehlerseite verlässt'])
	When(step, async ({ verwalter }) => {
		await verwalter.attemptsTo(leavePdfRefusal);
	});

// #690: the way the refusal page and the warning of the statement offer
When('der Liegenschaftsverwalter von der Fehlerseite zu den Einstellungen wechselt', async ({ verwalter }) => {
	await verwalter.attemptsTo(settingsFromPdfRefusal);
});

When('der Liegenschaftsverwalter von der Warnung zu den Einstellungen wechselt', async ({ verwalter }) => {
	await verwalter.attemptsTo(settingsFromCreditorWarning);
});

Then('warnt die Detailseite der Abrechnung {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(creditorWarningText).toContain(text);
});

Then('liest der Liegenschaftsverwalter auf der Fehlerseite {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(pdfRefusalText).toBe(text);
});

Then('nennt die Abrechnung das Mietverhältnis {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(tenancyOfStatement).toBe(text);
});

Then(
	'nennt die Position {string} den Wohnungsanteil {string}, den Zeitanteil {string} und den Betrag {string}',
	async ({ verwalter }, category: string, apartment: string, time: string, amount: string) => {
		await verwalter.sees(sharesOfPosition(category)).toEqual({ apartment, time, amount });
	}
);

Then('heisst die Summe der Kosten der Abrechnung {string}', async ({ verwalter }, label: string) => {
	await verwalter.sees(totalLabelOfStatement).toBe(label);
});

Then(
	'nennt die Position {string} die Rechnung {string} mit {string}',
	async ({ verwalter }, category: string, invoice: string, text: string) => {
		await verwalter.sees(invoiceOfPosition(category, invoice)).toContain(text);
	}
);

Then('nennt die Position {string} den Anteil {string}', async ({ verwalter }, category: string, share: string) => {
	await verwalter.sees(shareOfPosition(category)).toBe(share);
});

Then('nennt die Position {string} {string}', async ({ verwalter }, category: string, text: string) => {
	await verwalter.sees(invoicesOfPosition(category)).toContain(text);
});

Then('nennt die Position {string} nicht {string}', async ({ verwalter }, category: string, text: string) => {
	await verwalter.sees(invoicesOfPosition(category)).not.toContain(text);
});

When(
	'der Liegenschaftsverwalter die Rechnung {string} der Position {string} öffnet',
	async ({ verwalter }, invoice: string, category: string) => {
		await verwalter.attemptsTo(openInvoiceOfPosition(category, invoice));
	}
);

Then('weist die Abrechnung darauf hin: {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(laterInvoicesHint).toContain(text);
});

Then('weist die Abrechnung auf keine geänderten Rechnungen hin', async ({ verwalter }) => {
	await verwalter.sees(laterInvoicesHints).toBe(0);
});

// #454: invoices or the Tankbestand (Fachreview 454-1 V-15)
Then('weist die Abrechnung auf keine Änderung seit dem Erstellen hin', async ({ verwalter }) => {
	await verwalter.sees(laterInvoicesHints).toBe(0);
});

// the title leads the hint
Then('nennt der Hinweis auf Änderungen seit dem Erstellen den Titel {string}', async ({ verwalter }, title: string) => {
	await verwalter.sees(laterInvoicesHint).toMatch(new RegExp(`^${title}`));
});

When('der Liegenschaftsverwalter die Abrechnung nicht berichtigen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(startDecliningCorrection);
});

Then('fragt Dwello vor «Nicht berichtigen» {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(declineCorrectionQuestion).toContain(text);
});

When('der Liegenschaftsverwalter die Abrechnung nicht berichtigt', async ({ verwalter }) => {
	await verwalter.attemptsTo(declineCorrection);
});

// after a positive check on the same page
Then('bietet die Abrechnung «Nicht berichtigen» nicht mehr an', async ({ verwalter }) => {
	await verwalter.sees(declineCorrectionOffered).toBe(0);
});

Then(
	'nennt der Hinweis auf Änderungen seit dem Erstellen die Rechnung vom {string} über {string}',
	async ({ verwalter }, date: string, amount: string) => {
		await verwalter.sees(laterKeyInvoiceText(date)).toContain(amount);
	}
);

When('der Liegenschaftsverwalter die Rechnung vom {string} aus dem Hinweis auf der Abrechnung bearbeitet', async ({ verwalter }, date: string) => {
	await verwalter.attemptsTo(editLaterKeyInvoice(date));
});

Then('bietet der Hinweis auf Änderungen seit dem Erstellen das Berichtigen nicht an', async ({ verwalter }) => {
	await verwalter.sees(correctionFromHintOffered).toBe(0);
});


Then('nennt die Abrechnung {string}', async ({ verwalter }, language: string) => {
	await verwalter.sees(languageOfPdf).toBe(language);
});

Given('die Abrechnung {int} von {string} ist bezahlt', async ({ seed }, year: number, tenant: string) => {
	await seed.markPaid(tenant, year);
});

Given('die Zahlung der Abrechnung {int} von {string} ist inzwischen zurückgesetzt', async ({ seed }, year: number, tenant: string) => {
	await seed.resetPayment(tenant, year);
});

When('der Liegenschaftsverwalter die Abrechnung als am Tag des Versands bezahlt markiert', async ({ verwalter }) => {
	await verwalter.attemptsTo(markStatementPaidOn(inDays(0)));
});

Then(/^nennt der Verlauf "([^"]+)" am (?:Tag des Versands|heutigen Tag)$/, async ({ verwalter }, label: string) => {
	await verwalter.sees(history).toMatch(new RegExp(`${label}\\s*${escapeRegExp(sendingDay())}`));
});

// #403 (4): a day before the Abrechnungsdatum is saved only after the confirmation
Then(
	'fragt Dwello, ob das Zahlungsdatum vor dem Abrechnungsdatum vom Tag des Versands trotzdem gilt',
	async ({ verwalter }) => {
		await verwalter
			.sees(earlyPaidDateQuestion)
			.toBe(`Das Zahlungsdatum liegt vor dem Abrechnungsdatum vom ${sendingDay()}. Trotzdem speichern?`);
	}
);

When('der Liegenschaftsverwalter das frühere Zahlungsdatum bestätigt', async ({ verwalter }) => {
	await verwalter.attemptsTo(confirmEarlyPaidDate);
});

Then('nennt der Verlauf nicht {string}', async ({ verwalter }, label: string) => {
	await verwalter.sees(history).not.toContain(label);
});

Then('nennt der Verlauf {string} am {string}', async ({ verwalter }, label: string, date: string) => {
	await verwalter.sees(history).toMatch(new RegExp(`${label}\\s*${escapeRegExp(date)}`));
});

When('der Liegenschaftsverwalter die Zahlung zurücksetzt', async ({ verwalter }) => {
	await verwalter.attemptsTo(resetPayment);
});

When('der Liegenschaftsverwalter die Zahlung zurücksetzen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(openResetPaymentConfirmation);
});

Then('nennt der Verlauf das Zurücksetzen der Zahlung über {string} vom Tag des Versands', async ({ verwalter }, amount: string) => {
	await verwalter.sees(history).toContain(`Zahlung vom ${sendingDay()} über ${amount} zurückgesetzt ${sendingDay()}`);
});

// #999 (Fachreview 999-1 V-5): the Protokoll names the amount too
Then(
	'nennt das Protokoll mit heutigem Datum das Zurücksetzen der Zahlung der Abrechnung {int} von {string} über {string} vom Tag des Versands',
	async ({ verwalter, seed }, year: number, tenant: string, amount: string) => {
		const number = await seed.statementNumber(tenant, year);
		await verwalter
			.sees(auditEntryDay(`Zahlung vom ${sendingDay()} über ${amount} zur Abrechnung ${number} zurückgesetzt`))
			.toContain(sendingDay());
	}
);

When('der Liegenschaftsverwalter das Zurücksetzen bestätigt', async ({ verwalter }) => {
	await verwalter.attemptsTo(confirmResetPayment);
});

Then(
	'sagt die Bestätigung, dass die Abrechnung wieder als nicht bezahlt gilt und das Zahlungsdatum gelöscht wird',
	async ({ verwalter }) => {
		await verwalter.sees(resetConfirmation).toContain('gilt dann wieder als nicht bezahlt');
		await verwalter.sees(resetConfirmation).toContain(`Das Zahlungsdatum ${sendingDay()} wird gelöscht.`);
	}
);

// #999 (#959): payments on days after the sending, which «ging vor … Tagen hinaus» moved back
Given(
	'für die Abrechnung {int} von {string} sind vor {int} Tagen {string} Franken eingegangen',
	async ({ seed }, year: number, tenant: string, days: number, amount: string) => {
		await seed.paymentOn(tenant, year, inDays(-days), amount);
	}
);

Then(
	'nennt die Bestätigung des Zurücksetzens die Zahlung von vor {int} Tagen über {string}',
	async ({ verwalter }, days: number, amount: string) => {
		await verwalter.sees(resetConfirmation).toContain(`vom ${swissDate(inDays(-days))} über ${amount}`);
	}
);

Then('sagt die Bestätigung des Zurücksetzens {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(resetConfirmation).toContain(text);
});

// after the status as a positive anchor
Then('nennt das Panel Zahlung keine Teilzahlung', async ({ verwalter }) => {
	await verwalter.sees(openRestText).toBeNull();
});

Then(
	'nennt der Verlauf das Zurücksetzen der Teilzahlung über {string} von vor {int} Tagen',
	async ({ verwalter }, amount: string, days: number) => {
		await verwalter
			.sees(history)
			.toContain(`Teilzahlung vom ${swissDate(inDays(-days))} über ${amount} zurückgesetzt ${sendingDay()}`);
	}
);

Then('nennt der Verlauf die Teilzahlung über {string} von vor {int} Tagen', async ({ verwalter }, amount: string, days: number) => {
	await verwalter.sees(history).toMatch(new RegExp(`Teilzahlung über ${escapeRegExp(amount)}\\s*${escapeRegExp(swissDate(inDays(-days)))}`));
});

// after the payment rows as a positive anchor (Fachreview 999-1 V-2)
Then('nennt der Verlauf keine Teilzahlung über {string} von vor {int} Tagen', async ({ verwalter }, amount: string, days: number) => {
	await verwalter.sees(history).not.toMatch(new RegExp(`Teilzahlung über ${escapeRegExp(amount)}\\s*${escapeRegExp(swissDate(inDays(-days)))}`));
});

// the payment that reached the Saldo, not a part payment (Fachreview 999-1 M-1)
Then('nennt der Verlauf die Zahlung über {string} von vor {int} Tagen', async ({ verwalter }, amount: string, days: number) => {
	await verwalter.sees(history).toMatch(new RegExp(`(?<!Teil)Zahlung über ${escapeRegExp(amount)}\\s*${escapeRegExp(swissDate(inDays(-days)))}`));
});

// #120, #358: berichtigte Abrechnung
Given('die Abrechnung {int} von {string} ist ersetzt', async ({ seed }, year: number, tenant: string) => {
	await seed.replaceStatement(tenant, year);
});

Given('der Mietvertrag von {string} beginnt danach am {string}', async ({ seed }, tenant: string, date: string) => {
	await seed.contractStart(tenant, date);
});

Given('die Abrechnung {int} von {string} ist berichtigt', async ({ seed }, year: number, tenant: string) => {
	await seed.replaceStatement(tenant, year, true);
});

Given('die berichtigte Abrechnung {int} von {string} ist versendet und bezahlt', async ({ seed }, year: number, tenant: string) => {
	await seed.sendStatement(tenant, year, 'Berichtigte Abrechnung');
	await seed.markPaid(tenant, year, 'Berichtigte Abrechnung');
});

Given(
	'der Liegenschaftsverwalter ist auf der Detailseite der berichtigten Abrechnung {int} von {string}',
	async ({ verwalter, seed }, year: number, tenant: string) => {
		await verwalter.attemptsTo(openStatementDetail(`/statements/${seed.idOf(`Berichtigte Abrechnung ${tenant} ${year}`)}`));
	}
);

When('der Liegenschaftsverwalter den Entwurf neu berechnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(recalculateDraft);
});

When('der Liegenschaftsverwalter den Entwurf aus der Bestätigung neu berechnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(recalculateFromSending);
});

When('der Liegenschaftsverwalter die Abrechnung berichtigt', async ({ verwalter }) => {
	await verwalter.attemptsTo(correctStatement);
});

When('der Liegenschaftsverwalter die Abrechnung berichtigen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(openCorrectConfirmation);
});

// #454 (persona Anna 454 P-1): from the hint on what changed since
When('der Liegenschaftsverwalter die Abrechnung aus dem Hinweis berichtigen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(openCorrectionFromHint);
});

Given('die Rechnung {string} ist danach gelöscht', async ({ seed }, invoice: string) => {
	await seed.deleteInvoice(`Rechnung ${invoice}`);
});

When('der Liegenschaftsverwalter die berichtigte Abrechnung erstellt', async ({ verwalter }) => {
	await verwalter.attemptsTo(createCorrection);
});

When('der Liegenschaftsverwalter die berichtigte Abrechnung öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openCorrection);
});

When('der Liegenschaftsverwalter den Mietvertrag der ersetzten Abrechnung öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openReplacedContract);
});

Then('bestätigt Dwello {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(replacedDone).toContain(text);
});

Then('sagt die Abrechnung {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(paymentText).toContain(text);
});

// Fachreview 506-1 V-6: an open or settled Übertrag is not «mit der nächsten Abrechnung verrechnet»
Then('sagt die Abrechnung nicht {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(paymentText).toContain('Übertrag');
	await verwalter.sees(paymentText).not.toContain(text);
});

Then('sagt die Abrechnung, dass der Übertrag heute von Hand ausgeglichen wurde', async ({ verwalter }) => {
	await verwalter.sees(paymentText).toContain(`Übertrag von Hand ausgeglichen am ${swissDate(inDays(0))}`);
});

Then('nennt die Abrechnung keine Zahlungsfrist', async ({ verwalter }) => {
	await verwalter.sees(deadlineShown).toBe(0);
});

// #686 O-6: a draft's Zahlungsfrist counts from the sending
Then('erklärt die Abrechnung bei der Zahlungsfrist {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(deadlineHelp).toBe(text);
});

When('der Liegenschaftsverwalter die ersetzte Abrechnung öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openReplacedStatement);
});

Then(
	'nennt die Abrechnung, dass sie die Abrechnung {int} von {string} ersetzt',
	async ({ verwalter, seed }, year: number, tenant: string) => {
		await verwalter.sees(replacedStatementLink).toBe(statementPath(seed, tenant, year));
	}
);

// #506 (Fachreview 506-1 V-2): what the Bestätigung says about an Übertrag
Then('sagt die Bestätigung des Berichtigens {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(correctConfirmation).toContain(text);
});

Then('sagt die Bestätigung, dass die Abrechnung ersetzt wird und unverändert bleibt', async ({ verwalter }) => {
	await verwalter.sees(correctConfirmation).toContain('durch eine berichtigte Abrechnung ersetzt');
	await verwalter.sees(correctConfirmation).toContain('bleibt unverändert erhalten');
});

Then(
	'sagt die Bestätigung, dass die berichtigte Abrechnung anrechnet, was der Liegenschaftsverwalter auf diese und die ersetzten Abrechnungen insgesamt zurückerstattet hat',
	async ({ verwalter }) => {
		await verwalter.sees(correctConfirmation).toContain('die Sie auf diese und die ersetzten Abrechnungen insgesamt zurückerstattet haben.');
	}
);

Then('nennt die Bestätigung die Verjährung nach fünf Jahren', async ({ verwalter }) => {
	await verwalter.sees(correctConfirmation).toContain('fünf Jahren (Art. 128 Ziff. 1 OR)');
});

Then(
	'warnt die berichtigte Abrechnung, dass ihre Akontobeiträge {string} anders sind als die {string} der ersetzten Abrechnung {int} von {string}',
	async ({ verwalter, seed }, now: string, before: string, year: number, tenant: string) => {
		// the replaced one: once the correction exists, it has the same year (WebKit, PR #515)
		const replaced = await seed.statementNumber(tenant, year, 'replaced');
		await verwalter
			.sees(advanceDiffersText)
			.toContain(`Die Akontobeiträge dieser Abrechnung (${now}) sind anders als in der ersetzten Abrechnung ${replaced} (${before}). Stimmt ein früherer Betrag am Mietvertrag nicht, löschen Sie diesen Entwurf, tragen Sie den Betrag mit seinem «Gültig ab» ein und erstellen Sie die berichtigte Abrechnung erneut.`);
	}
);

Then('zieht die Abrechnung {string} Akontobeiträge ab', async ({ verwalter }, amount: string) => {
	await verwalter.sees(advancePaidOfStatement).toContain(amount);
});

Then('rechnet die Abrechnung {string} als bereits bezahlt an', async ({ verwalter }, amount: string) => {
	await verwalter.sees(priorPaymentsAmount).toBe(francs(amount));
});

Then('beträgt der Saldo der Abrechnung {string}', async ({ verwalter }, amount: string) => {
	await verwalter.sees(balanceAmount).toBe(francs(amount));
});

Then('bietet die Detailseite weder Zahlung noch Mahnung noch Bearbeitung noch Berichtigung der Abrechnung an', async ({ verwalter }) => {
	await verwalter.sees(changeOffers).toBe(0);
});

Then(
	'ist der Liegenschaftsverwalter auf der Detailseite der berichtigten Abrechnung {int} von {string}',
	async ({ verwalter, seed }, year: number, tenant: string) => {
		await verwalter.sees(pageAddressInApp).toBe(`/statements/${seed.idOf(`Berichtigte Abrechnung ${tenant} ${year}`)}`);
	}
);

When('der Liegenschaftsverwalter den Versand trotzdem bestätigt', async ({ verwalter }) => {
	await verwalter.attemptsTo(confirmSending);
});

// A-5 (#114): the warning starts with the tenant's full name
Then(
	'warnt die Bestätigung, dass {string} ausgezogen ist: {string}',
	async ({ verwalter, names }, tenant: string, rest: string) => {
		await verwalter.sees(sendConfirmation).toContain(`${names.get(tenant)} ist ausgezogen. ${rest}`);
	}
);

// Persona W3c Anna P-2: on the page itself, before the dialog
Then(
	'warnt die Detailseite der Abrechnung, dass {string} ausgezogen ist: {string}',
	async ({ verwalter, names }, tenant: string, rest: string) => {
		await verwalter.sees(oldAddressWarningText).toContain(`${names.get(tenant)} ist ausgezogen. ${rest}`);
	}
);

Given('die Rechnung der Kategorie {string} vom {string} hat keinen Verteilschlüssel', async ({ seed }, category: string, date: string) => {
	await seed.invoiceWithoutKey(`${category} ${date}`);
});

// #403: the Übertrag of the previous statement of the same Mietvertrag; a refund carried over subtracts, a Nachzahlung adds
Then(
	/^(zieht|zählt) die Abrechnung den Übertrag "([^"]+)" aus der Abrechnung (\d+) von "([^"]+)" (?:ab|dazu)$/,
	async ({ verwalter, seed }, verb: string, amount: string, year: string, tenant: string) => {
		const sign = verb === 'zieht' ? '−' : '+';
		await verwalter.sees(carryOver).toBe(`Übertrag aus Abrechnung ${await seed.statementNumber(tenant, Number(year))} ${sign} ${amount}`);
	}
);

Then(
	'steht im PDF der Übertrag {string} aus der Abrechnung {int} von {string}',
	async ({ verwalter, seed }, amount: string, year: number, tenant: string) => {
		const number = (await seed.statementNumber(tenant, year)).replace(/-/g, '-\\s?'); // broken after a hyphen
		await verwalter.sees(downloadedPdfText).toMatch(new RegExp(`Übertrag aus Abrechnung ${number}: ${amount}`));
	}
);

Given('der Mietvertrag von {string} endet am {string}', async ({ seed }, tenant: string, date: string) => {
	await seed.contractEnd(tenant, date);
});

Then('bietet die Abrechnung kein Zurücksetzen der Zahlung an', async ({ verwalter }) => {
	await verwalter.sees(resetOffers).toBe(0);
});

// #403 (5): what the tenant already paid on a sent or overdue statement, also a part
When(
	'der Liegenschaftsverwalter die Abrechnung berichtigt, auf die schon {string} Franken bezahlt sind',
	async ({ verwalter }, amount: string) => {
		await verwalter.attemptsTo(correctStatementPaid(amount));
	}
);

Given(
	'die Abrechnung {int} von {string} ist berichtigt, auf sie sind {string} Franken bezahlt',
	async ({ seed }, year: number, tenant: string, amount: string) => {
		await seed.replaceStatement(tenant, year, true, amount);
	}
);

Then('steht in der Bestätigung bei «Bereits bezahlt» {string}', async ({ verwalter }, amount: string) => {
	await verwalter.sees(correctPaidAmount).toBe(amount);
});

Then('erklärt die Bestätigung «Bereits bezahlt» mit {string}', async ({ verwalter }, help: string) => {
	await verwalter.sees(correctPaidAmountHelp).toBe(help);
});

Then('fragt die Bestätigung nicht nach dem bereits Bezahlten', async ({ verwalter }) => {
	await verwalter.sees(correctPaidAmountAsked).toBe(0);
});

Then(
	'steht im PDF, dass auf die Abrechnung {int} von {string} bereits {string} bezahlt sind',
	async ({ verwalter, seed }, year: number, tenant: string, amount: string) => {
		// the PDF may break the number after a hyphen
		const number = (await seed.statementNumber(tenant, year)).replace(/-/g, '-\\s?');
		await verwalter.sees(downloadedPdfText).toMatch(new RegExp(`Bereits bezahlt auf ${number}`));
		await verwalter.sees(downloadedPdfText).toContain(`bereits bezahlt CHF ${amount}`);
	}
);

Then('folgt die Kostenaufstellung im üblichen Abstand auf den Status', async ({ verwalter }) => {
	await verwalter.sees(gapAboveCostBreakdown).toBe(32);
});

Given(
	'der Tankbestand vom {string} im Gebäude {string} ist danach {string} Franken',
	async ({ seed }, date: string, building: string, amount: string) => {
		await seed.changeFuelStock(building, date, amount);
	}
);

When('der Liegenschaftsverwalter den Übertrag als ausgeglichen markiert', async ({ verwalter }) => {
	await verwalter.attemptsTo(settleCarryOver);
});

// #524: what only the new PDF prints, after a change of a sent statement
Then('rät die Abrechnung {string}', async ({ verwalter }, advice: string) => {
	await verwalter.sees(pdfChangedAdvice).toBe(advice);
});

Then('rät die Abrechnung kein neues PDF', async ({ verwalter }) => {
	await verwalter.sees(pdfChangedAdvice).toBeNull();
});

Then('nennt der Verlauf nach dem Versand ein neues PDF', async ({ verwalter }) => {
	await verwalter.sees(history).toMatch(/Versendet.*Neues PDF erstellt/);
});

// #969 (A): the PDF of a statement sent before #449, kept before a change discards it
Then('bietet der Verlauf das PDF vor der Änderung an', async ({ verwalter }) => {
	await verwalter.sees(pdfBeforeChangeOffered).toBe(true);
});

When('der Liegenschaftsverwalter das PDF vor der Änderung im Verlauf herunterlädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(downloadPdfBeforeChange);
});

When('der Liegenschaftsverwalter das versendete PDF im Verlauf herunterlädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(downloadSentPdf);
});

Then('bietet der Verlauf das versendete PDF an', async ({ verwalter }) => {
	await verwalter.sees(sentPdfHref).toMatch(/^\/documents\/[0-9a-f-]+\/pdf$/);
});

// #528: a Kategorie billed with different Verteilschlüssel
Then('sagt der Entwurf, dass {string} mit verschiedenen Verteilschlüsseln abgerechnet wird', async ({ verwalter }, category: string) => {
	await verwalter.sees(splitKeysText('draft')).toContain(`${category} wird in mehreren Positionen abgerechnet`);
});

Then(
	'nennt der Hinweis auf verschiedene Verteilschlüssel die Rechnung {string} mit {string}',
	async ({ verwalter }, invoice: string, key: string) => {
		await verwalter.sees(splitKeysLineText('draft', invoice)).toContain(`«${key}»`);
	}
);

Then('nennt der Hinweis auf verschiedene Verteilschlüssel die Rechnung {string} nicht', async ({ verwalter }, invoice: string) => {
	await verwalter.sees(splitKeysLines(invoice)).toBe(0);
});

When(
	'der Liegenschaftsverwalter im Hinweis auf verschiedene Verteilschlüssel die Rechnung {string} öffnet',
	async ({ verwalter }, invoice: string) => {
		await verwalter.attemptsTo(openSplitKeysInvoice(invoice));
	}
);

When('der Liegenschaftsverwalter «Neu berechnen» wählt', async ({ verwalter }) => {
	await verwalter.attemptsTo(askToRecalculate);
});

Then('nennt die Frage vor dem Neuberechnen die Rechnung {string} mit {string}', async ({ verwalter }, invoice: string, key: string) => {
	await verwalter.sees(splitKeysLineText('question', invoice)).toContain(`«${key}»`);
});

Then('nennt die Frage vor dem Neuberechnen keine Rechnung mit einem anderen Verteilschlüssel', async ({ verwalter }) => {
	await verwalter.sees(recalculateQuestion).toContain('neu berechnen');
	await verwalter.sees(splitKeysHints('question')).toBe(0);
});

Then('nennt die Vorschau die Rechnung {string} mit {string}', async ({ verwalter }, invoice: string, key: string) => {
	await verwalter.sees(splitKeysLineText('preview', invoice)).toContain(`«${key}»`);
});

Then('sagt der Entwurf nicht, dass eine Kategorie mit verschiedenen Verteilschlüsseln abgerechnet wird', async ({ verwalter }) => {
	await verwalter.sees(statusOfStatement).toContain('Entwurf');
	await verwalter.sees(splitKeysHints('draft')).toBe(0);
});

// #534: a sent statement delivered again by letter
When('der Liegenschaftsverwalter die Abrechnung erneut per Brief zustellt', async ({ verwalter }) => {
	await verwalter.attemptsTo(redeliverByLetter);
});

When('der Liegenschaftsverwalter die Abrechnung erneut per Brief zustellen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(askToRedeliver);
});

Then('erklärt die Bestätigung des erneuten Zustellens {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(redeliverConfirmation).toContain(text);
});

Then('bietet die Abrechnung kein erneutes Zustellen an', async ({ verwalter }) => {
	await verwalter.sees(redeliverOffers).toBe(0);
});

// #968: the new PDF after a change of a sent statement
Then('nennt die Abrechnung das neue PDF als noch zu versenden', async ({ verwalter }) => {
	await verwalter.sees(newPdfStillToSend).toBe(true);
});

Then('nennt die Abrechnung das neue PDF nicht mehr als noch zu versenden', async ({ verwalter }) => {
	await verwalter.sees(newPdfStillToSend).toBe(false);
});

When('der Liegenschaftsverwalter das neue PDF als versendet markiert', async ({ verwalter }) => {
	await verwalter.attemptsTo(markNewPdfSent);
});

// #968: the Verlauf only grows (Persona Dr. Weber 534-2 P-1)
Then('nennt der Verlauf zuerst das PDF des Versands, dann den Versand und dann das neue PDF', async ({ verwalter }) => {
	await verwalter.sees(history).toMatch(/PDF erstellt.*Versendet per Brief.*Neues PDF erstellt/);
});

// Code-Review 999b C-4: Mahnung and the reset of the header are there too, not only no sideways scrolling
Then('bietet die Detailseite eine Mahnung und das Zurücksetzen der Zahlung an', async ({ verwalter }) => {
	await verwalter.sees(reminderOffers).toBe(1);
	await verwalter.sees(resetOffers).toBe(1);
});

Given('der Liegenschaftsverwalter ist bei den weiteren Aktionen der Abrechnung', async ({ verwalter }) => {
	await verwalter.attemptsTo(stayAtMoreActions);
});

// #1096: the control the landlord used keeps the focus; the page stays where it was
Then('steht der Fokus wieder auf «Neu berechnen»', async ({ verwalter }) => {
	await verwalter.sees(focusedText).toBe('Neu berechnen');
});

Then('nennt die Detailseite der Abrechnung {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(discontinuedNoteText).toBe(text);
});

Then('nennt die Detailseite der Abrechnung zur neuen Fläche {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(sizeChangeNoteText).toBe(text);
});

// #658: the cost table switches to the line cards by the width of its region, so no column is cut
Then('zeigt die Detailseite die ganze Kostenaufstellung, ohne seitlich zu verschieben', async ({ verwalter }) => {
	await verwalter.sees(detailCostsHiddenSideways).toBe(0);
});

// #658: from a 64rem panel the table shows, and nothing of it scrolls out of view
Then('zeigt die Detailseite die Kostenaufstellung als Tabelle, ohne seitlich zu verschieben', async ({ verwalter }) => {
	await verwalter.sees(costTableScrollsBy).toBe(0);
});
