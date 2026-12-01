import { createBdd, type DataTable } from 'playwright-bdd';
import { cancelEditing } from '../tasks/form';
import { chooseInMainNav, goBackInBrowser } from '../tasks/app-frame';
import { chooseSignOut } from '../tasks/authentication';
import { errorMessage, errorMessageShown } from '../questions/form';
import { test } from '../fixtures/test';
import { day, longDay, withDays } from '../fixtures/dates';
import {
	apartmentChoiceLabel,
	apartmentChoices,
	apartmentHint,
	apartmentSelectable,
	apartmentSelectDescription,
	startDateDescription,
	chosenApartmentId,
	chosenTenantId,
	chosenTenantName,
	confirmation,
	durationChosen,
	enteredAdvancePayment,
	enteredBaseRent,
	failure,
	fixedApartmentName,
	fixedTenantName,
	billedUntilHelpText,
	feeHelpText,
	partiesHelpText,
	reviewHint,
	rentTakenOverText,
	reviewed,
	runningContractHintText,
	startHint,
	tenantChoices,
	withdrawNoticeHelp,
	advancePaymentHelpText,
	noAdvanceNoticeText,
	runningContractEditHintText,
	enteredFlatRate,
	flatRateWarningShown,
	flatRateWarningText,
	billedUntilErrorText,
	startDateWarning,
	startDateAsked,
	billedUntilAsked,
	timesInWizard,
	brokenStepNames,
	brokenStepValues,
	noticeHintText,
	announcedTotal,
	leaveQuestion
} from '../questions/contract-form';
import { pageTitleText } from '../questions/app-frame';
import { contractListed } from '../questions/contracts';
import { pageAddress, pageTitle } from '../questions/navigation';
import { restoredDraftText, saveStatusText, shownStepNameLines } from '../questions/wizard';
import { escapeRegExp } from '../questions/pattern';
import {
	chooseFixedTerm,
	discardChanges,
	keepEditing,
	openContractFromParties,
	followNoticeHint,
	agreeManagementFee,
	enterBilledUntil,
	changeBaseRent,
	changeFlatRateUtilityCharge,
	enterAdvancePayment,
	untickOneCategory,
	enterFlatRateUtilityCharge,
	deleteDraftAndSave,
	openContractEdit,
	openNewContract,
	saveEndDate,
	saveStartDate,
	withdrawNotice,
	chooseTenant,
	chooseApartment,
	chooseTenantAndApartment,
	chooseTenantWhileLoading,
	contractsCannotBeLoaded,
	contractsLoadAgain,
	enterBaseRent,
	retryContracts,
	retryContractsInVain,
	createTenantForContract,
	discardDraft,
	goBackToStep,
	goToNextStep,
	goToRentWith,
	openNewContractFor,
	newContractAfterEnd,
	openRunningContract,
	registerContract,
	rentApartment,
	reopenNewContract,
	reviewContract,
	enterStartDate,
	enterStartAndBilledUntil,
	saveContract,
	changeAdvancePaymentFrom,
	saveStartWithAdvance,
	saveDuration
} from '../tasks/contract-form';
import { searchContracts } from '../tasks/contracts';

const { Given, When, Then } = createBdd(test);

Given('der Liegenschaftsverwalter ist auf der Seite "Neuer Mietvertrag"', async ({ verwalter }) => {
	await verwalter.attemptsTo(openNewContract);
});

When(
	'der Liegenschaftsverwalter den Mieter {string} wählt, bevor die Seite fertig geladen ist',
	async ({ verwalter, seed }, tenant: string) => {
		await verwalter.attemptsTo(chooseTenantWhileLoading(seed.idOf(tenant)!));
	}
);

When(
	'der Liegenschaftsverwalter die Wohnung {string} ab {string} für {string} Franken vermietet',
	async ({ verwalter, seed }, apartment: string, startDate: string, baseRent: string) => {
		await verwalter.attemptsTo(rentApartment({ apartmentId: seed.idOf(apartment)!, startDate: day(startDate), baseRent }));
	}
);

When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} für {string} Franken vermietet',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string, baseRent: string) => {
		await verwalter.attemptsTo(
			registerContract({ tenantId: seed.idOf(tenant)!, apartmentId: seed.idOf(apartment)!, startDate: day(startDate), baseRent })
		);
	}
);

When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} für {string} Franken mit {string} Franken Akonto bis zur Prüfung erfasst',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string, baseRent: string, advancePayment: string) => {
		await verwalter.attemptsTo(
			reviewContract({ tenantId: seed.idOf(tenant)!, apartmentId: seed.idOf(apartment)!, startDate: day(startDate), baseRent, advancePayment })
		);
	}
);

When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} für {string} Franken vermietet und den Vertragsbeginn bestätigt',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string, baseRent: string) => {
		await verwalter.attemptsTo(
			registerContract({ tenantId: seed.idOf(tenant)!, apartmentId: seed.idOf(apartment)!, startDate, baseRent, confirmPastStart: true })
		);
	}
);

When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} ohne Nettomiete vermieten will',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string) => {
		await verwalter.attemptsTo(
			reviewContract({ tenantId: seed.idOf(tenant)!, apartmentId: seed.idOf(apartment)!, startDate: day(startDate), baseRent: '' })
		);
	}
);

When('der Liegenschaftsverwalter ohne Angaben weitergeht', async ({ verwalter }) => {
	await verwalter.attemptsTo(goToNextStep);
});

When('der Liegenschaftsverwalter weitergeht', async ({ verwalter }) => {
	await verwalter.attemptsTo(goToNextStep);
});

When('der Liegenschaftsverwalter den Mieter {string} wählt', async ({ verwalter, seed }, tenant: string) => {
	await verwalter.attemptsTo(chooseTenant(seed.idOf(tenant)!));
});

When(
	'der Liegenschaftsverwalter den Mieter {string} und die Wohnung {string} wählt',
	async ({ verwalter, seed }, tenant: string, apartment: string) => {
		await verwalter.attemptsTo(chooseTenantAndApartment(seed.idOf(tenant)!, seed.idOf(apartment)!));
	}
);

When('der Liegenschaftsverwalter zum Schritt {string} zurückgeht', async ({ verwalter }, step: string) => {
	await verwalter.attemptsTo(goBackToStep(step));
});

When('der Liegenschaftsverwalter die Seite "Neuer Mietvertrag" später wieder öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(reopenNewContract);
});

When('der Liegenschaftsverwalter seine Angaben verwirft', async ({ verwalter }) => {
	await verwalter.attemptsTo(discardDraft);
});

When(
	'der Liegenschaftsverwalter im Mietvertrag den neuen Mieter {string} erfasst',
	async ({ verwalter, seed }, tenant: string) => {
		await verwalter.attemptsTo(createTenantForContract(seed.unique(tenant)));
	}
);

Then(
	'sieht der Liegenschaftsverwalter die Bestätigung, dass der Mietvertrag von {string} gespeichert ist',
	async ({ verwalter, names }, tenant: string) => {
		await verwalter.sees(confirmation).toContain(`Mietvertrag von ${names.get(tenant) ?? tenant} gespeichert`);
	}
);

Then('zeigt die Prüfung {string} mit {string}', async ({ verwalter, names }, label: string, value: string) => {
	const date = day(value);
	await verwalter.sees(reviewed(label)).toContain(date === value ? (names.get(value) ?? value) : longDay(date));
});

Then('ist im Mietvertrag der Mieter {string} gewählt', async ({ verwalter, names }, tenant: string) => {
	await verwalter.sees(chosenTenantName).toBe(names.get(tenant) ?? tenant);
});

Then('ist im Mietvertrag die Wohnung {string} gewählt', async ({ verwalter, seed }, apartment: string) => {
	await verwalter.sees(chosenApartmentId).toBe(seed.idOf(apartment)!);
});

Then('ist im Mietvertrag kein Mieter gewählt', async ({ verwalter }) => {
	await verwalter.sees(chosenTenantId).toBe('');
});

// Both wizards (#57): the input is «Ihre Angaben», «Entwurf» is only the statement status
Then('sieht der Liegenschaftsverwalter, dass seine Angaben wiederhergestellt sind', async ({ verwalter }) => {
	await verwalter.sees(restoredDraftText).toContain('Angaben wiederhergestellt');
});

Then(
	'erfährt der Liegenschaftsverwalter, dass seine Angaben nur in diesem Browser aufbewahrt und noch nicht gespeichert sind',
	async ({ verwalter }) => {
		await verwalter.sees(saveStatusText).toContain(
			'Noch nicht gespeichert: Dwello bewahrt Ihre Angaben nur in diesem Browser auf.'
		);
	}
);

Then('der Mietvertrag von {string} ist in der Liste auffindbar', async ({ verwalter, names }, tenant: string) => {
	const name = names.get(tenant) ?? tenant;
	await verwalter.attemptsTo(searchContracts(name));
	await verwalter.sees(contractListed(name)).toBe(true);
});

Then(
	'kann der Liegenschaftsverwalter die Wohnung {string} nicht auswählen',
	async ({ verwalter, seed }, apartment: string) => {
		await verwalter.sees(apartmentSelectable(seed.idOf(apartment)!)).toBe(false);
	}
);

Given(
	'der Liegenschaftsverwalter ist auf der Bearbeitungsseite des Mietvertrags von {string}',
	async ({ verwalter, seed }, tenant: string) => {
		await verwalter.attemptsTo(openContractEdit(seed.idOf(`Mietvertrag ${tenant}`)!));
	}
);

When('der Liegenschaftsverwalter den Mietzins auf {string} Franken ändert', async ({ verwalter }, baseRent: string) => {
	await verwalter.attemptsTo(changeBaseRent(baseRent));
});

When('der Liegenschaftsverwalter das Vertragsende {string} speichern will', async ({ verwalter }, date: string) => {
	await verwalter.attemptsTo(saveEndDate(date));
});

When(
	'der Liegenschaftsverwalter das Vertragsende {string} speichert und die Folge bestätigt',
	async ({ verwalter }, date: string) => {
		await verwalter.attemptsTo(saveEndDate(date, { confirmPast: true }));
	}
);

Given(
	'der Mietvertrag von {string} ist auf den {string} gekündigt',
	async ({ seed }, tenant: string, date: string) => {
		await seed.notice(tenant, date);
	}
);

When('der Liegenschaftsverwalter die Kündigung aufhebt', async ({ verwalter }) => {
	await verwalter.attemptsTo(withdrawNotice);
});

// the chosen option, not just one of the offered ones
Then('zeigt die Vertragsdauer {string}', async ({ verwalter }, duration: string) => {
	await verwalter.sees(durationChosen(duration)).toBe(true);
});

When('der Liegenschaftsverwalter den Vertragsbeginn {string} speichert', async ({ verwalter }, date: string) => {
	await verwalter.attemptsTo(saveStartDate(date));
});

When('der Liegenschaftsverwalter den Mietzins leert', async ({ verwalter }) => {
	await verwalter.attemptsTo(changeBaseRent(''));
});

When('der Liegenschaftsverwalter den Entwurf löscht und den Mietvertrag speichert', async ({ verwalter }) => {
	await verwalter.attemptsTo(deleteDraftAndSave);
});

Given('die Mietverträge der Wohnung {string} lassen sich nicht laden', async ({ verwalter, seed }, apartment: string) => {
	await verwalter.attemptsTo(contractsCannotBeLoaded(seed.idOf(apartment)!));
});

Then('sieht der Liegenschaftsverwalter bei der Wohnung den Hinweis {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(apartmentHint).toContain(text);
});

Then('sieht der Liegenschaftsverwalter beim Vertragsbeginn den Hinweis {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(startHint).toContain(text);
});

Then('sieht der Liegenschaftsverwalter in der Prüfung den Hinweis {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(reviewHint).toContain(text);
});

When('der Liegenschaftsverwalter in der Auswahl die Wohnung {string} wählt', async ({ verwalter, seed }, apartment: string) => {
	await verwalter.attemptsTo(chooseApartment(seed.idOf(apartment)!));
});

// #1142: the help says which apartments can be chosen, in the words of «frei (Wohnung)»
Then('sagt die Hilfe zur Wohnung nur {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(apartmentSelectDescription).toBe(text);
});

Then(
	'liest ein Screenreader bei der Wohnungsauswahl den Hinweis {string} vor',
	async ({ verwalter }, text: string) => {
		await verwalter.sees(apartmentSelectDescription).toContain(text);
	}
);

Then('liest ein Screenreader beim Vertragsbeginn den Hinweis {string} vor', async ({ verwalter }, text: string) => {
	await verwalter.sees(startDateDescription).toContain(text);
});

When('der Liegenschaftsverwalter die Nettomiete {string} einträgt', async ({ verwalter }, baseRent: string) => {
	await verwalter.attemptsTo(enterBaseRent(baseRent));
});

When('die Mietverträge der Wohnung {string} sich wieder laden lassen', async ({ verwalter }, _apartment: string) => {
	await verwalter.attemptsTo(contractsLoadAgain);
});

When('der Liegenschaftsverwalter die Mietverträge der Wohnung erneut lädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(retryContracts);
});

Then('ist die Nettomiete {string} noch eingetragen', async ({ verwalter }, baseRent: string) => {
	await verwalter.sees(enteredBaseRent).toBe(baseRent);
});

Then('sieht der Liegenschaftsverwalter bei der Wohnung keinen Hinweis mehr', async ({ verwalter }) => {
	await verwalter.sees(apartmentHint).toBeNull();
});

Then('sieht der Liegenschaftsverwalter beim Vertragsbeginn keinen Hinweis mehr', async ({ verwalter }) => {
	await verwalter.sees(startHint).toBeNull();
});

When('der Liegenschaftsverwalter die Mietverträge der Wohnung erneut zu laden versucht', async ({ verwalter }) => {
	await verwalter.attemptsTo(retryContractsInVain);
});

Then(
	'steht bei der Wohnung {string} in der Auswahl {string}',
	async ({ verwalter, seed }, apartment: string, text: string) => {
		await verwalter.sees(apartmentChoiceLabel(seed.idOf(apartment)!)).toContain(text);
	}
);

// #1265: the start of the label, which a narrow field does not cut
Then(
	'beginnt die Wohnung {string} in der Auswahl mit {string}',
	async ({ verwalter, seed }, apartment: string, text: string) => {
		await verwalter.sees(apartmentChoiceLabel(seed.idOf(apartment)!)).toMatch(new RegExp(`^${escapeRegExp(text)}`));
	}
);

Then('meldet Dwello den Fehler {string}', async ({ verwalter }, message: string) => {
	await verwalter.sees(failure).toContain(message);
});
Then(
	'nennt der Mietvertrag den Mieter {string} und die Wohnung {string}',
	async ({ verwalter, names }, tenant: string, number: string) => {
		await verwalter.sees(fixedTenantName).toBe(names.get(tenant) ?? tenant);
		await verwalter.sees(fixedApartmentName).toContain(`Wohnung ${number}`);
	}
);

// after the names above, so an error page does not pass
Then('kann der Liegenschaftsverwalter Mieter und Wohnung nicht ändern', async ({ verwalter }) => {
	await verwalter.sees(tenantChoices).toBe(0);
	await verwalter.sees(apartmentChoices).toBe(0);
});

Then(
	'erfährt der Liegenschaftsverwalter, dass er bei einem Mieterwechsel einen neuen Mietvertrag erfasst',
	async ({ verwalter }) => {
		await verwalter.sees(partiesHelpText).toContain('Bei einem Mieterwechsel');
		// the place where it goes on, not only the rule (code review m-5)
		await verwalter.sees(partiesHelpText).toContain('mit «Enddatum erfassen»');
	}
);

When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} für {string} Franken ohne Angabe zur Verwaltungspauschale vermieten will',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string, baseRent: string) => {
		await verwalter.attemptsTo(
			reviewContract({ tenantId: seed.idOf(tenant)!, apartmentId: seed.idOf(apartment)!, startDate: day(startDate), baseRent, managementFee: null })
		);
	}
);

When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} für {string} Franken mit einer Verwaltungspauschale von {string} % bis zur Prüfung erfasst',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string, baseRent: string, fee: string) => {
		await verwalter.attemptsTo(
			reviewContract({ tenantId: seed.idOf(tenant)!, apartmentId: seed.idOf(apartment)!, startDate: day(startDate), baseRent, managementFee: fee })
		);
	}
);

When(
	'der Liegenschaftsverwalter einträgt, dass die Nebenkosten bis {string} ausserhalb von Dwello abgerechnet sind',
	async ({ verwalter }, date: string) => {
		await verwalter.attemptsTo(enterBilledUntil(date));
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass Dwello die Nebenkosten erst ab dem Tag nach «Abgerechnet bis» abrechnet',
	async ({ verwalter }) => {
		await verwalter.sees(billedUntilHelpText).toContain('erst ab dem Tag danach');
	}
);

When('der Liegenschaftsverwalter einträgt, dass im Mietvertrag die Verwaltungspauschale zum Satz des Abrechnungslaufs vereinbart ist', async ({ verwalter }) => {
	await verwalter.attemptsTo(agreeManagementFee());
});

When(
	'der Liegenschaftsverwalter einträgt, dass im Mietvertrag die Verwaltungspauschale mit einem eigenen Satz von {string} % vereinbart ist',
	async ({ verwalter }, rate: string) => {
		await verwalter.attemptsTo(agreeManagementFee(rate));
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass {string} einen Mietvertrag ohne Vertragsende für die Wohnung {string} hat',
	async ({ verwalter, names }, tenant: string, apartment: string) => {
		await verwalter.sees(runningContractHintText).toContain(names.get(tenant) ?? tenant);
		await verwalter.sees(runningContractHintText).toContain(`Wohnung ${apartment}`);
	}
);

When('der Liegenschaftsverwalter den laufenden Mietvertrag im Hinweis öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openRunningContract);
});

Then(
	'erfährt der Liegenschaftsverwalter, dass der Mietvertrag beim Tod des Mieters weiterläuft',
	async ({ verwalter }) => {
		await verwalter.sees(partiesHelpText).toContain('Stirbt der Mieter, endet der Mietvertrag nicht');
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass er die Adresse der Erben als Korrespondenzadresse einträgt',
	async ({ verwalter }) => {
		await verwalter.sees(partiesHelpText).toContain('unter «Korrespondenzadresse» die Adresse ein, an die die Post für die Erben geht');
	}
);

// #1267: the heirs, and a third party entering the contract, end it by an Aufhebungsvereinbarung too
Then(
	'erfährt der Liegenschaftsverwalter, dass er das Vertragsende auch nach einer Aufhebungsvereinbarung mit den Erben erfasst',
	async ({ verwalter }) => {
		await verwalter.sees(partiesHelpText).toContain(
			'erst, wenn die Erben oder Sie gekündigt haben oder wenn Sie mit den Erben eine Aufhebungsvereinbarung getroffen haben'
		);
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass er beim Eintritt eines Dritten «Aufhebungsvereinbarung» wählt',
	async ({ verwalter }) => {
		await verwalter.sees(partiesHelpText).toContain('Wählen Sie für das Vertragsende «Aufhebungsvereinbarung».');
		await verwalter.sees(partiesHelpText).toContain('Eine unterschriebene Vereinbarung braucht es dafür nicht: Es genügen Ihre Zustimmung oder das Urteil.');
	}
);

When('der Liegenschaftsverwalter aus dem Mietvertrag einen neuen Mietvertrag erfassen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(newContractAfterEnd);
});

// the link carries the start; that the wizard takes it from `?start=` is tested in contract-wizard.test.ts
Then('schlägt der neue Mietvertrag den Vertragsbeginn {string} vor', async ({ verwalter }, date: string) => {
	await verwalter.sees(pageAddress).toMatch(new RegExp(`start=${date}`));
});

Given(
	'der Liegenschaftsverwalter erfasst einen Mietvertrag für die Wohnung {string}',
	async ({ verwalter, seed }, apartment: string) => {
		await verwalter.attemptsTo(openNewContractFor(seed.idOf(apartment)!));
	}
);

When(
	'der Liegenschaftsverwalter für {string} ab {string} bis zur Miete weitergeht',
	async ({ verwalter, seed }, tenant: string, startDate: string) => {
		await verwalter.attemptsTo(goToRentWith(seed.idOf(tenant)!, day(startDate)));
	}
);

Then(
	'schlägt der Schritt "Miete" die Nettomiete {string} und das Akonto {string} aus dem letzten Mietvertrag der Wohnung vor',
	async ({ verwalter }, baseRent: string, advancePayment: string) => {
		await verwalter.sees(enteredBaseRent).toBe(baseRent);
		await verwalter.sees(enteredAdvancePayment).toBe(advancePayment);
		await verwalter.sees(rentTakenOverText).toContain('aus dem letzten Mietvertrag dieser Wohnung');
	}
);

// a new fee during the tenancy is a one-sided change of the contract (Art. 269d Abs. 1 and 3 OR, #77)
Then(
	'erfährt der Liegenschaftsverwalter, dass er eine neue Verwaltungspauschale mindestens zehn Tage vor Beginn der Kündigungsfrist begründet mitteilt',
	async ({ verwalter }) => {
		await verwalter.sees(feeHelpText).toContain('mitteilen und begründen, mindestens zehn Tage vor Beginn der Kündigungsfrist');
		await verwalter.sees(feeHelpText).toContain('frühestens ab dem nächstmöglichen Kündigungstermin');
	}
);

// the help names who can withdraw a notice, after the glossary «Kündigung aufheben»
Then(
	'erfährt der Liegenschaftsverwalter bei «Kündigung aufheben», wann sich eine Kündigung aufheben lässt',
	async ({ verwalter }) => {
		await verwalter.sees(withdrawNoticeHelp).toContain('gemeinsam zurücknehmen');
		await verwalter.sees(withdrawNoticeHelp).toContain('die Schlichtungsbehörde oder ein Gericht');
		await verwalter.sees(withdrawNoticeHelp).toContain('weder der Mieter noch der Vermieter allein');
		await verwalter.sees(withdrawNoticeHelp).toContain('Der Mietvertrag läuft dann ohne Ende weiter.');
	}
);

// #66: the Akonto covers only the Nebenkosten agreed in the Mietvertrag (Art. 257a Abs. 2 OR)
Then(
	'erfährt der Liegenschaftsverwalter, dass das Akonto ein Vorschuss für die im Mietvertrag vereinbarten Nebenkosten ist',
	async ({ verwalter }) => {
		await verwalter.sees(advancePaymentHelpText).toContain('für die im Mietvertrag vereinbarten Nebenkosten');
	}
);

// #66: a rent increase follows Art. 269d OR; a befristeter Mietvertrag has no Kündigungstermin before its end (#76)
Then(
	'erfährt der Liegenschaftsverwalter, dass eine Mietzinserhöhung das amtliche Formular braucht und frühestens auf den nächsten Kündigungstermin gilt',
	async ({ verwalter }) => {
		await verwalter.sees(runningContractEditHintText).toContain('frühestens auf den nächsten Kündigungstermin');
		await verwalter.sees(runningContractEditHintText).toContain('mit dem amtlichen Formular');
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass bei einem befristeten Mietvertrag eine Mietzinserhöhung erst nach dem Vertragsende möglich ist',
	async ({ verwalter }) => {
		await verwalter.sees(runningContractEditHintText).toContain('erst nach dem Vertragsende möglich');
	}
);

// #66: without Akonto usually a Nebenkostenpauschale, or no Nebenkosten agreed; then no box stays ticked
Then(
	'erfährt der Liegenschaftsverwalter, dass der Mieter ohne Akonto meist eine Nebenkostenpauschale bezahlt',
	async ({ verwalter }) => {
		await verwalter.sees(noAdvanceNoticeText).toContain('meist eine Nebenkostenpauschale');
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass er sonst alle Häkchen bei «Vereinbarte Nebenkosten» entfernt',
	async ({ verwalter }) => {
		await verwalter.sees(noAdvanceNoticeText).toContain('bei «Vereinbarte Nebenkosten» alle Häkchen');
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass vereinbarte Nebenkosten ohne Akonto ganz mit der Nebenkostenabrechnung bezahlt werden',
	async ({ verwalter }) => {
		await verwalter.sees(noAdvanceNoticeText).toContain('bezahlt der Mieter sie ganz mit der Nebenkostenabrechnung');
	}
);

// #388: an increase the contract provides for still needs the official form
Then(
	'erfährt der Liegenschaftsverwalter, dass er eine Erhöhung begründet und mit dem amtlichen Formular mitteilt',
	async ({ verwalter }) => {
		await verwalter.sees(runningContractEditHintText).toContain('begründet und mit dem amtlichen Formular mit, sonst ist sie nichtig');
	}
);

// #429: «Nebenkostenpauschale» counts in «Monatlich total», never billed
When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} für {string} Franken mit {string} Franken Nebenkostenpauschale bis zur Prüfung erfasst',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string, baseRent: string, flatRate: string) => {
		await verwalter.attemptsTo(
			reviewContract({
				tenantId: seed.idOf(tenant)!,
				apartmentId: seed.idOf(apartment)!,
				startDate: day(startDate),
				baseRent,
				flatRateUtilityCharge: flatRate
			})
		);
	}
);

// #464 (#90): the help at the Akonto field; the wording follows the domain review
Then(
	'erfährt der Liegenschaftsverwalter, dass Dwello das vereinbarte Akonto abrechnet und fehlende Zahlungen ausserhalb von Dwello geregelt werden',
	async ({ verwalter }) => {
		await verwalter.sees(advancePaymentHelpText).toContain('ausserhalb von Dwello');
	}
);

Then('erfährt der Liegenschaftsverwalter, dass eine Erhöhung des Akontos das amtliche Formular braucht', async ({ verwalter }) => {
	await verwalter.sees(advancePaymentHelpText).toContain('amtlichen Formular');
});

When('der Liegenschaftsverwalter das Akonto ab {string} auf {string} Franken ändert', async ({ verwalter }, date: string, amount: string) => {
	await verwalter.attemptsTo(changeAdvancePaymentFrom(date, amount));
});

When('der Liegenschaftsverwalter die Nebenkostenpauschale auf {string} Franken setzt', async ({ verwalter }, amount: string) => {
	await verwalter.attemptsTo(changeFlatRateUtilityCharge(amount));
});

When('der Liegenschaftsverwalter eine Nebenkostenpauschale von {string} Franken einträgt', async ({ verwalter }, amount: string) => {
	await verwalter.attemptsTo(enterFlatRateUtilityCharge(amount));
});

Then('erfährt der Liegenschaftsverwalter, wo er eine Nebenkostenpauschale einträgt', async ({ verwalter }) => {
	await verwalter.sees(noAdvanceNoticeText).toContain('bei «Nebenkostenpauschale pro Monat» ein');
});

When('der Liegenschaftsverwalter ein Akonto von {string} Franken einträgt', async ({ verwalter }, amount: string) => {
	await verwalter.attemptsTo(enterAdvancePayment(amount));
});

Then('warnt das Formular zur Nebenkostenpauschale {string}', async ({ verwalter }, message: string) => {
	await verwalter.sees(flatRateWarningText).toContain(message);
});

When('der Liegenschaftsverwalter eine der Nebenkosten abwählt', async ({ verwalter }) => {
	await verwalter.attemptsTo(untickOneCategory);
});

Then('warnt das Formular nicht mehr zur Nebenkostenpauschale', async ({ verwalter }) => {
	await verwalter.sees(flatRateWarningShown).toBe(false);
});

Then('warnt das Formular, dass Dwello die angekreuzten Nebenkosten trotzdem abrechnet', async ({ verwalter }) => {
	await verwalter.sees(flatRateWarningText).toContain('rechnet ihm trotzdem alle angekreuzten Nebenkosten ab');
});

Then(
	'schlägt der Schritt "Miete" die Nebenkostenpauschale {string} aus dem letzten Mietvertrag der Wohnung vor',
	async ({ verwalter }, amount: string) => {
		await verwalter.sees(enteredFlatRate).toBe(amount);
		await verwalter.sees(rentTakenOverText).toContain('aus dem letzten Mietvertrag dieser Wohnung');
	}
);

// #453 (#328, #337): «Abgerechnet bis» in the wizard «Neuer Mietvertrag»
When('der Liegenschaftsverwalter den Vertragsbeginn {string} einträgt', async ({ verwalter }, date: string) => {
	await verwalter.attemptsTo(enterStartDate(day(date)));
});

Then('sieht der Liegenschaftsverwalter beim Vertragsbeginn die Warnung {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(startDateWarning).toContain(text);
});

When(
	'der Liegenschaftsverwalter {string} die Wohnung {string} ab {string} für {string} Franken bis {string} abgerechnet bis zur Prüfung erfasst',
	async ({ verwalter, seed }, tenant: string, apartment: string, startDate: string, baseRent: string, billedUntil: string) => {
		await verwalter.attemptsTo(
			reviewContract({ tenantId: seed.idOf(tenant)!, apartmentId: seed.idOf(apartment)!, startDate, baseRent, billedUntil, confirmPastStart: true })
		);
	}
);

When('der Liegenschaftsverwalter den Mietvertrag speichert', async ({ verwalter }) => {
	await verwalter.attemptsTo(saveContract);
});

Then('fragt der Assistent nach dem Vertragsbeginn, aber nicht nach «Abgerechnet bis»', async ({ verwalter }) => {
	await verwalter.sees(startDateAsked).toBe(true);
	await verwalter.sees(billedUntilAsked).toBe(false);
});

When(
	'der Liegenschaftsverwalter ab dem Vertragsbeginn {string} einträgt, dass die Nebenkosten bis {string} ausserhalb von Dwello abgerechnet sind',
	async ({ verwalter }, startDate: string, billedUntil: string) => {
		await verwalter.attemptsTo(enterStartAndBilledUntil(startDate, billedUntil));
	}
);

Then(
	'erfährt der Liegenschaftsverwalter, dass Dwello keine Abrechnung erstellt, wenn der Mietvertrag bis «Abgerechnet bis» endet',
	async ({ verwalter }) => {
		await verwalter.sees(billedUntilHelpText).toContain('oder in denen der Mietvertrag bis dahin endet');
	}
);

When(
	'der Liegenschaftsverwalter den Vertragsbeginn {string} mit {string} Franken Akonto ab {string} speichert',
	async ({ verwalter }, date: string, amount: string, from: string) => {
		await verwalter.attemptsTo(saveStartWithAdvance(date, amount, from));
	}
);

// #499: the refusal names the Dwello statement and offers no correction
Then('sagt Dwello bei «Abgerechnet bis» {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(billedUntilErrorText).toContain(text);
});

Then(
	'nennt Dwello bei «Abgerechnet bis» die Abrechnung {int} von {string}',
	async ({ verwalter, seed }, year: number, tenant: string) => {
		await verwalter.sees(billedUntilErrorText).toContain(`Für ${year} gibt es schon die Abrechnung ${await seed.statementNumber(tenant, year)} in Dwello.`);
	}
);

Then('rät die Fehlermeldung nicht zum Berichtigen', async ({ verwalter }) => {
	await verwalter.sees(errorMessageShown('berichtigen')).toBe(false);
});

// #667 (Dr. Weber W-04, W-07): the refusal names the other contract's tenant by the name the scenario gave
Then('sieht der Liegenschaftsverwalter die Ablehnung {string}', async ({ verwalter, names }, text: string) => {
	const named = [...names].reduce((shown, [given, seeded]) => shown.replaceAll(given, seeded), withDays(text));
	await verwalter.sees(errorMessage).toContain(named);
});

Then('sieht der Liegenschaftsverwalter in der Prüfung keinen Hinweis mehr', async ({ verwalter }) => {
	await verwalter.sees(reviewHint).toBeNull();
});

// #667 (Dr. Weber W-08): also what only a screen reader reads counts
Then('steht im Assistenten {string} nur einmal', async ({ verwalter }, text: string) => {
	await verwalter.sees(timesInWizard(text)).toBe(1);
});

// #667 (Dr. Weber W-10)
Then('bricht die Schrittanzeige keinen Namen eines Schritts mitten im Wort um', async ({ verwalter }) => {
	await verwalter.sees(brokenStepNames).toEqual([]);
});

// #1179: each step on a line of its own, named on screen, in both wizards
Then('nennt die Schrittanzeige untereinander die Schritte', async ({ verwalter }, table: DataTable) => {
	await verwalter.sees(shownStepNameLines).toEqual(table.raw().map(([name]) => name));
});

// #1146 (Dr. Weber P-1, Helga P-1)
Then('bricht die Schrittanzeige keine Angabe eines erledigten Schritts mitten im Wort um', async ({ verwalter }) => {
	await verwalter.sees(brokenStepValues).toEqual([]);
});

// #668 (Persona Sven S-4): heading and page title name the tenant
Then('heisst die Bearbeitungsseite {string}', async ({ verwalter, seed }, title: string) => {
	await verwalter.sees(pageTitleText).toBe(seed.withNames(title));
	await verwalter.sees(pageTitle).toBe(`${seed.withNames(title)} - Dwello`);
});

// #668 (Persona Sven S-3): a live region says the changed total once typing pauses (code review 668-s3 C-1)
Then('sagt das Formular das Monatlich total {string} an', async ({ verwalter }, amount: string) => {
	await verwalter.sees(announcedTotal).toBe(`Monatlich total ${amount}`);
});

// #668 (fallback review on #1150): an amount that is none clears the total heard before
Given(
	'der Liegenschaftsverwalter hat die Nettomiete {string} eingetragen und das Formular hat {string} angesagt',
	async ({ verwalter }, baseRent: string, amount: string) => {
		await verwalter.attemptsTo(enterBaseRent(baseRent));
		await verwalter.sees(announcedTotal).toBe(`Monatlich total ${amount}`);
	}
);

Then('sagt das Formular kein Monatlich total an', async ({ verwalter }) => {
	await verwalter.sees(announcedTotal).toBe('');
});

// #668 (Persona Helga H15-3)
When('der Liegenschaftsverwalter den Mietvertrag befristen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(chooseFixedTerm);
});

Then('fragt der Hinweis zum Vertragsende {string}', async ({ verwalter }, question: string) => {
	await verwalter.sees(noticeHintText).toContain(question);
});

// #668 (Persona Sven N-3, code review n-4): leaving the edit form with unsaved changes asks first
Then('fragt Dwello vor dem Verlassen {string}', async ({ verwalter }, question: string) => {
	await verwalter.sees(leaveQuestion).toBe(question);
});

When('der Liegenschaftsverwalter die Bearbeitung abbricht und die Änderungen verwirft', async ({ verwalter }) => {
	await verwalter.attemptsTo(cancelEditing, discardChanges);
});

When('der Liegenschaftsverwalter die Bearbeitung abbricht und weiter bearbeitet', async ({ verwalter }) => {
	await verwalter.attemptsTo(cancelEditing, keepEditing);
});

// #668 (fallback review on #1150): «Abmelden» asks before the session ends
When('der Liegenschaftsverwalter sich im Benutzermenü abmelden will', async ({ verwalter }) => {
	await verwalter.attemptsTo(chooseSignOut);
});

When('der Liegenschaftsverwalter sich im Benutzermenü abmelden will und weiter bearbeitet', async ({ verwalter }) => {
	await verwalter.attemptsTo(chooseSignOut, keepEditing);
});

When('der Liegenschaftsverwalter bei Mieter und Wohnung den Mietvertrag öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openContractFromParties);
});

When('der Liegenschaftsverwalter dem Hinweis zum Vertragsende folgt', async ({ verwalter }) => {
	await verwalter.attemptsTo(followNoticeHint);
});

When(
	'der Liegenschaftsverwalter in der Hauptnavigation {string} wählt und die Änderungen verwirft',
	async ({ verwalter }, label: string) => {
		await verwalter.attemptsTo(chooseInMainNav(label), discardChanges);
	}
);

When('der Liegenschaftsverwalter im Browser zurückgeht und die Änderungen verwirft', async ({ verwalter }) => {
	await verwalter.attemptsTo(goBackInBrowser, discardChanges);
});

// #1148: an Aufhebungsvereinbarung is ended like a notice, by agreement only
Given(
	'der Mietvertrag von {string} ist mit einer Aufhebungsvereinbarung auf den {string} beendet',
	async ({ seed }, tenant: string, date: string) => {
		await seed.endByAgreement(tenant, date);
	}
);

When('der Liegenschaftsverwalter als Vertragsdauer {string} speichert', async ({ verwalter }, label: string) => {
	await verwalter.attemptsTo(saveDuration(label));
});

Then(
	'erfährt der Liegenschaftsverwalter bei «Aufhebungsvereinbarung zurücknehmen», dass das nur gemeinsam geht',
	async ({ verwalter }) => {
		await verwalter.sees(withdrawNoticeHelp).toContain('Aufhebungsvereinbarung zurücknehmen');
		await verwalter.sees(withdrawNoticeHelp).toContain('die Aufhebungsvereinbarung gemeinsam zurücknehmen');
		await verwalter.sees(withdrawNoticeHelp).toContain('weder der Mieter noch der Vermieter');
	}
);
