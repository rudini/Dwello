import { createBdd } from 'playwright-bdd';
import { inDays, swissDate } from '../fixtures/dates';
import { test } from '../fixtures/test';
import {
	alreadyImportedPaymentOf,
	ignoredCreditsText,
	noProposalText,
	paymentImportResultText,
	proposedPaymentCount,
	proposedPaymentOf,
	takeOverButtonText,
	readingPossible,
	unassignedCreditCount,
	unassignedCreditText,
	unassignedCreditsText
} from '../questions/statement-payment-import';
import { history } from '../questions/statement-detail';
import {
	assignCredit,
	assignOpenAmount,
	failTakingOver,
	ignoreCredit,
	holdTakingOver,
	noteCredit,
	noteCreditFrom,
	openPaymentImport,
	leaveProposalForLater,
	startTakingOver,
	takeOverPayments,
	uploadBankStatement,
	uploadPdfAsBankStatement
} from '../tasks/statement-payment-import';

const { Given, When, Then } = createBdd(test);

// #1516: Zahlungen aus dem Bankauszug übernehmen
Given(
	'im Bankauszug ist vor {int} Tagen eine Gutschrift über {string} Franken mit der QR-Referenz der Abrechnung {int} von {string} gebucht',
	async ({ verwalter, seed }, days: number, amount: string, year: number, tenant: string) => {
		await verwalter.attemptsTo(noteCredit(amount, inDays(-days), seed.idOf(`Abrechnung ${tenant} ${year}`)!));
	}
);

Given(
	'im Bankauszug ist vor {int} Tagen eine Gutschrift über {string} Franken ohne QR-Referenz gebucht',
	async ({ verwalter }, days: number, amount: string) => {
		await verwalter.attemptsTo(noteCredit(amount, inDays(-days), null));
	}
);

Given('der Liegenschaftsverwalter hat den Bankauszug hochgeladen', async ({ verwalter }) => {
	await verwalter.attemptsTo(uploadBankStatement());
});

Given('der Liegenschaftsverwalter hat die Zahlungen aus dem Bankauszug übernommen', async ({ verwalter }) => {
	await verwalter.attemptsTo(uploadBankStatement(), takeOverPayments);
	await verwalter.sees(paymentImportResultText).toContain('übernommen');
});

When('der Liegenschaftsverwalter den Bankauszug hochladen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(openPaymentImport);
});

When('der Liegenschaftsverwalter den Bankauszug hochlädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(uploadBankStatement());
});

When('der Liegenschaftsverwalter den Bankauszug als ZIP-Datei hochlädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(uploadBankStatement(true));
});

When('der Liegenschaftsverwalter eine PDF-Datei als Bankauszug hochlädt', async ({ verwalter }) => {
	await verwalter.attemptsTo(uploadPdfAsBankStatement);
});

When('der Liegenschaftsverwalter die Zahlungen übernimmt', async ({ verwalter }) => {
	await verwalter.attemptsTo(takeOverPayments);
});

Then(
	'schlägt Dwello für {string} die Zahlung über {string} von vor {int} Tagen vor',
	async ({ verwalter, names }, tenant: string, amount: string, days: number) => {
		const proposal = proposedPaymentOf(names.get(tenant) ?? tenant);
		await verwalter.sees(proposal).toContain(`${amount}`);
		await verwalter.sees(proposal).toContain(swissDate(inDays(-days)));
		await verwalter.sees(proposal).not.toContain('Teilzahlung');
	}
);

Then(
	'schlägt Dwello für {string} die Teilzahlung über {string} von vor {int} Tagen vor',
	async ({ verwalter, names }, tenant: string, amount: string, days: number) => {
		const proposal = proposedPaymentOf(names.get(tenant) ?? tenant);
		await verwalter.sees(proposal).toContain('Teilzahlung');
		await verwalter.sees(proposal).toContain(`${amount}`);
		await verwalter.sees(proposal).toContain(swissDate(inDays(-days)));
	}
);

// a negative check: the step before it names what the page shows instead
Then('schlägt Dwello keine Zahlung vor', async ({ verwalter }) => {
	await verwalter.sees(proposedPaymentCount).toBe(0);
});

Then(
	'nennt Dwello die Gutschrift über {string} für {string} als bereits übernommen',
	async ({ verwalter, names }, amount: string, tenant: string) => {
		await verwalter.sees(alreadyImportedPaymentOf(names.get(tenant) ?? tenant)).toContain(amount);
	}
);

Then('sagt Dwello zu den Vorschlägen {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(noProposalText).toContain(text);
});

Then('sagt Dwello zum Bankauszug {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(unassignedCreditsText).toContain(text);
});

Then('bestätigt Dwello die Übernahme mit {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(paymentImportResultText).toContain(text);
});

Then('nennt der Vorschlag für {string} {string}', async ({ verwalter, names }, tenant: string, text: string) => {
	await verwalter.sees(proposedPaymentOf(names.get(tenant) ?? tenant)).toContain(text);
});

// the payment taken over is dated on its booking day
Then('nennt der Verlauf {string} von vor {int} Tagen', async ({ verwalter }, label: string, days: number) => {
	await verwalter.sees(history).toMatch(new RegExp(`${label}\\s*${swissDate(inDays(-days)).replaceAll('.', '\\.')}`));
});

Given('die Übernahme der Zahlungen schlägt fehl', async ({ verwalter }) => {
	await verwalter.attemptsTo(failTakingOver);
});

Given('die Übernahme der Zahlungen bekommt noch keine Antwort', async ({ verwalter }) => {
	await verwalter.attemptsTo(holdTakingOver);
});

When('der Liegenschaftsverwalter die Zahlungen übernehmen will', async ({ verwalter }) => {
	await verwalter.attemptsTo(startTakingOver);
});

Then('lässt sich der Bankauszug nicht noch einmal lesen', async ({ verwalter }) => {
	await verwalter.sees(readingPossible).toBe(false);
});

// #1517: Zahlungen ohne QR-Referenz zuordnen
Given(
	'im Bankauszug ist vor {int} Tagen eine Gutschrift über {string} Franken von {string} ohne QR-Referenz gebucht',
	async ({ verwalter, names }, days: number, amount: string, payer: string) => {
		await verwalter.attemptsTo(noteCreditFrom(amount, inDays(-days), names.get(payer) ?? payer));
	}
);

Then(
	'nennt Dwello die nicht zugeordnete Gutschrift über {string} mit dem Grund {string}',
	async ({ verwalter }, amount: string, reason: string) => {
		await verwalter.sees(unassignedCreditText(amount)).toContain(reason);
	}
);

When(
	'der Liegenschaftsverwalter die Gutschrift über {string} der Abrechnung {int} von {string} zuordnet',
	async ({ verwalter, seed }, amount: string, year: number, tenant: string) => {
		await verwalter.attemptsTo(assignCredit(amount, seed.idOf(`Abrechnung ${tenant} ${year}`)!));
	}
);

When('der Liegenschaftsverwalter die Gutschrift über {string} ignoriert', async ({ verwalter }, amount: string) => {
	await verwalter.attemptsTo(ignoreCredit(amount));
});

Then('sagt Dwello zu früher ignorierten Gutschriften {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(ignoredCreditsText).toContain(text);
});

// a negative check: the step before it names what the page shows instead
Then('nennt Dwello keine nicht zugeordnete Gutschrift', async ({ verwalter }) => {
	await verwalter.sees(unassignedCreditCount).toBe(0);
});

Then(
	'nennt Dwello zur Gutschrift über {string} den Auftraggeber {string} und die Mitteilung {string}',
	async ({ verwalter, names }, amount: string, payer: string, text: string) => {
		await verwalter.sees(unassignedCreditText(amount)).toContain(names.get(payer) ?? payer);
		await verwalter.sees(unassignedCreditText(amount)).toContain(text);
	}
);

When(
	'der Liegenschaftsverwalter für die Gutschrift über {string} den offenen Betrag der Abrechnung {int} von {string} festhält',
	async ({ verwalter, seed }, amount: string, year: number, tenant: string) => {
		await verwalter.attemptsTo(assignOpenAmount(amount, seed.idOf(`Abrechnung ${tenant} ${year}`)!));
	}
);

// #1590: einzelne Vorschläge nicht übernehmen
When('der Liegenschaftsverwalter die Zahlung für {string} für später offen lässt', async ({ verwalter, names }, tenant: string) => {
	await verwalter.attemptsTo(leaveProposalForLater(names.get(tenant) ?? tenant));
});

Then('nennt die Schaltfläche zum Übernehmen {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(takeOverButtonText).toBe(text);
});
