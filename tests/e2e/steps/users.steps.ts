import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures/test';
import {
	changeRoleFocused,
	confirmationText,
	controlsOf,
	focusedPlace,
	focusedText,
	newInvitationOffered,
	newUserRoleChosen,
	apiAnswer,
	pageOffers,
	removeOffered,
	roleChoiceOf,
	settingsHint,
	overviewHint,
	errorPageHint,
	invitationRefusalText,
	lastAdministratorText,
	selfMarkText,
	emailHelpText,
	pageActions,
	pageTitle,
	roleOf,
	settingsEntries,
	shownInvitationLink,
	shownInvitationTitle,
	statusOf
} from '../questions/users';
import { signInWithPassword } from '../tasks/authentication';
import { openPage } from '../tasks/navigation';
import { downloadStatementPdf, openStatementDetail } from '../tasks/statement-detail';
import { downloadedFileHeader, downloadedFileName } from '../questions/download';
import { statementPath } from '../questions/statements';
import {
	addUser,
	createInvitation,
	giveRole,
	goToUsers,
	openInvitation,
	openUsers,
	setPassword,
	signInFromInvitation,
	confirmRemoving,
	renameBuildingThroughTheApi,
	signedInWithPassword,
	startRemoving,
	toggleActive
} from '../tasks/users';

const { Given, When, Then } = createBdd(test);

// #1527: the signed-in Liegenschaftsverwalter is an Administrator; «der Benutzer» is the one the scenario added
const ROLE: Record<string, 'administrator' | 'manager' | 'viewer'> = { Administrator: 'administrator', Verwalter: 'manager', Betrachter: 'viewer' };
const SELF = 'verwalter@example.com'; // fixtures/session.ts
const userEmail = (names: Map<string, string>) => names.get('E-Mail Benutzer')!;

Given('der Liegenschaftsverwalter ist auf der Seite "Benutzer"', async ({ verwalter }) => {
	await verwalter.attemptsTo(goToUsers);
});

Given('der Liegenschaftsverwalter hat einen Benutzer mit der Rolle {string} hinzugefügt', async ({ seed }, role: string) => {
	await seed.user(ROLE[role]);
});

Given('der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle {string}', async ({ seed }, role: string) => {
	await seed.user(ROLE[role], { deactivated: true });
});

Given(
	'der Liegenschaftsverwalter hat einen deaktivierten Benutzer mit der Rolle {string}, der ein Passwort hat',
	async ({ seed }, role: string) => {
		await seed.user(ROLE[role], { password: true, deactivated: true });
	}
);

Given('ein Besucher ist als Benutzer mit der Rolle {string} angemeldet', async ({ besucher, seed, names }, role: string) => {
	await seed.user(ROLE[role], { password: true });
	await besucher.attemptsTo(signedInWithPassword(userEmail(names), names.get('Passwort Benutzer')!));
});

Given('der Benutzer wurde inzwischen deaktiviert', async ({ seed }) => {
	await seed.deactivateUser();
});

// #1685: an Administrator other than the signed-in Liegenschaftsverwalter
Given('ein weiterer Administrator hat einen Benutzer mit der Rolle {string} hinzugefügt', async ({ seed }, role: string) => {
	await seed.userByOtherAdministrator(ROLE[role]);
});

Given('ein weiterer Administrator hat den Zugangsschlüssel {string} erstellt', async ({ seed }, title: string) => {
	await seed.accessKeyByOtherAdministrator(title);
});

Given('der weitere Administrator wurde inzwischen deaktiviert', async ({ seed }) => {
	await seed.deactivateOtherAdministrator();
});

Given('der weitere Administrator wurde inzwischen zum Verwalter', async ({ seed }) => {
	await seed.otherAdministratorAsManager();
});

Given('ein weiterer Administrator wurde inzwischen deaktiviert', async ({ seed }) => {
	await seed.deactivateOtherAdministrator();
});

Given('der Benutzer wurde inzwischen deaktiviert und wieder aktiviert', async ({ seed }) => {
	await seed.deactivateUser();
	await seed.reactivateUser();
});

Given('der Benutzer hat über den Einladungslink sein Passwort festgelegt', async ({ seed }) => {
	await seed.userPassword();
});

Given('ein Besucher hat den Einladungslink des Benutzers geöffnet', async ({ besucher, seed, names }) => {
	await seed.holdLocalAccounts(); // the page sets a password: a Konto mit Passwort
	await besucher.attemptsTo(openInvitation(names.get('Einladungslink Benutzer')!));
});

Given('der Liegenschaftsverwalter ist der einzige aktive Administrator', async ({ seed }) => {
	await seed.onlyAdministrator(SELF);
});

When('der Liegenschaftsverwalter die Benutzer öffnet', async ({ verwalter }) => {
	await verwalter.attemptsTo(openUsers);
});

When('der Liegenschaftsverwalter einen Benutzer mit der Rolle {string} hinzufügt', async ({ verwalter, seed, names }, role: string) => {
	const email = `${seed.unique('user').replace(' ', '-')}@dwello.test`;
	names.set('E-Mail Benutzer', email);
	seed.addedUser(email);
	await verwalter.attemptsTo(addUser(email, role));
});

When('der Liegenschaftsverwalter dem Benutzer die Rolle {string} gibt', async ({ verwalter, names }, role: string) => {
	await verwalter.attemptsTo(giveRole(userEmail(names), role));
});

When('der Liegenschaftsverwalter den Benutzer deaktiviert', async ({ verwalter, names }) => {
	await verwalter.attemptsTo(toggleActive(userEmail(names)));
});

When('der Liegenschaftsverwalter den Benutzer wieder aktiviert', async ({ verwalter, names }) => {
	await verwalter.attemptsTo(toggleActive(userEmail(names)));
});

When('der Liegenschaftsverwalter für den Benutzer einen neuen Einladungslink erstellt', async ({ verwalter, names }) => {
	await verwalter.attemptsTo(createInvitation(userEmail(names)));
});

When('der Liegenschaftsverwalter den Benutzer entfernen will', async ({ verwalter, names }) => {
	await verwalter.attemptsTo(startRemoving(userEmail(names)));
});

When('der Liegenschaftsverwalter das Entfernen des Benutzers bestätigt', async ({ verwalter }) => {
	await verwalter.attemptsTo(confirmRemoving);
});

When('der Besucher sich selbst auf der Seite "Benutzer" die Rolle {string} geben will', async ({ besucher, names }, role: string) => {
	await besucher.attemptsTo(goToUsers, giveRole(userEmail(names), role));
});

When('der Besucher ein Passwort festlegt', async ({ besucher }) => {
	await besucher.attemptsTo(setPassword('ein-langes-Passwort-1527'));
});

When('ein Besucher den Einladungslink des Benutzers öffnet', async ({ besucher, names }) => {
	await besucher.attemptsTo(openInvitation(names.get('Einladungslink Benutzer')!));
});

When('der Besucher sich mit der E-Mail-Adresse und dem Passwort des Benutzers anmeldet', async ({ besucher, names }) => {
	await besucher.attemptsTo(signInWithPassword(userEmail(names), names.get('Passwort Benutzer')!));
});

When('der Besucher die Einstellungen öffnet', async ({ besucher }) => {
	await besucher.attemptsTo(openPage('/config'));
});

When('der Besucher die Seite {string} aufruft', async ({ besucher }, path: string) => {
	await besucher.attemptsTo(openPage(path));
});

When('der Besucher die Detailseite von {string} öffnet', async ({ besucher, seed }, tenant: string) => {
	await besucher.attemptsTo(openPage(`/tenants/${seed.idOf(tenant)}`));
});

Then(
	'führen die Benutzer den Benutzer mit der Rolle {string} und dem Status {string}',
	async ({ verwalter, names }, role: string, status: string) => {
		await verwalter.sees(roleOf(userEmail(names))).toBe(role);
		await verwalter.sees(statusOf(userEmail(names))).toBe(status);
	}
);

Then('zeigen die Benutzer den Einladungslink für den Benutzer', async ({ verwalter, names }) => {
	await verwalter.sees(shownInvitationTitle).toBe(`Einladungslink für ${userEmail(names)}`);
	await verwalter.sees(shownInvitationLink).toMatch(/\/invite\?token=[\w-]{40,}$/);
});

// the Liegenschaftsverwalter opens it himself: the besucher would take his session from the shared page first
Then('gilt der frühere Einladungslink des Benutzers nicht mehr', async ({ verwalter, names }) => {
	await verwalter.attemptsTo(openInvitation(names.get('Einladungslink Benutzer')!));
	await verwalter.sees(invitationRefusalText).toContain('Dieser Link gilt nicht mehr');
});

Then('sieht der Besucher beim Einladungslink den Hinweis {string}', async ({ besucher }, text: string) => {
	await besucher.sees(invitationRefusalText).toBe(text);
});

Then('fragt Dwello den Liegenschaftsverwalter {string}', async ({ verwalter, names }, text: string) => {
	await verwalter.sees(confirmationText).toBe(text.replaceAll('<Adresse des Benutzers>', userEmail(names)));
});

Then('führen die Benutzer den Benutzer nicht mehr', async ({ verwalter, names }) => {
	await verwalter.sees(pageTitle).toBe('Benutzer');
	await verwalter.sees(controlsOf(userEmail(names))).toBe(0);
	await verwalter.sees(roleOf(userEmail(names))).toBeNull();
});

Then('fragt Dwello den Besucher {string}', async ({ besucher }, text: string) => {
	await besucher.sees(confirmationText).toBe(text);
});

Then('kann der Liegenschaftsverwalter sich selbst weder deaktivieren noch eine andere Rolle geben', async ({ verwalter }) => {
	await verwalter.sees(roleOf(SELF)).toBe('Administrator'); // the row is there
	await verwalter.sees(controlsOf(SELF)).toBe(0);
});

Then('lesen die Benutzer beim Liegenschaftsverwalter {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(lastAdministratorText(SELF)).toBe(text);
});

// #1688
Then('kennzeichnen die Benutzer die Zeile des Liegenschaftsverwalters mit {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(selfMarkText(SELF)).toBe(text);
});

Then('erklärt die Hilfe zur E-Mail-Adresse {string}', async ({ verwalter }, text: string) => {
	await verwalter.sees(emailHelpText).toBe(text);
});

Then('führen die Einstellungen den Eintrag {string}', async ({ besucher }, entry: string) => {
	await besucher.sees(settingsEntries).toContain(entry);
});

Then(
	'führen die Einstellungen keinen der Einträge {string}, {string}, {string}, {string}, {string}, {string}, {string} und {string}',
	async ({ besucher }, a: string, b: string, c: string, d: string, e: string, f: string, g: string, h: string) => {
		await besucher.sees(settingsEntries).toContain('Kategorien'); // the overview is shown
		for (const entry of [a, b, c, d, e, f, g, h]) await besucher.sees(settingsEntries).not.toContain(entry);
	}
);

Then('sieht der Besucher auf der Fehlerseite {string}', async ({ besucher }, text: string) => {
	await besucher.sees(errorPageHint).toBe(text);
});

Then('zeigt die Detailseite dem Besucher den Mieter {string}', async ({ besucher, names }, tenant: string) => {
	await besucher.sees(pageTitle).toBe(names.get(tenant));
});

Then('bietet die Detailseite des Mieters dem Besucher nicht {string} an', async ({ besucher }, action: string) => {
	await besucher.sees(pageActions).not.toContain(action);
});

When('der Besucher beim Einladungslink die Anmeldung wählt', async ({ besucher }) => {
	await besucher.attemptsTo(signInFromInvitation);
});

Then('steht der Fokus auf dem Einladungslink für den Benutzer', async ({ verwalter, names }) => {
	await verwalter.sees(focusedPlace).toBe('users-link-title');
	await verwalter.sees(focusedText).toBe(`Einladungslink für ${userEmail(names)}`);
});

Then('ist für den nächsten Benutzer die Rolle {string} gewählt', async ({ verwalter }, role: string) => {
	await verwalter.sees(newUserRoleChosen(ROLE[role])).toBe(true);
});

Then('steht der Fokus beim Benutzer auf «Rolle ändern»', async ({ verwalter, names }) => {
	await verwalter.sees(roleOf(userEmail(names))).toBe('Administrator'); // the change is saved
	await verwalter.sees(changeRoleFocused(userEmail(names))).toBe(true);
});

Then('zeigt die Auswahl der Rolle beim Benutzer {string}', async ({ verwalter, names }, role: string) => {
	await verwalter.sees(roleChoiceOf(userEmail(names))).toBe(ROLE[role]);
});

Then('bieten die Benutzer beim Benutzer «Benutzer entfernen» an, aber keinen neuen Einladungslink', async ({ verwalter, names }) => {
	await verwalter.sees(removeOffered(userEmail(names))).toBe(1);
	await verwalter.sees(newInvitationOffered(userEmail(names))).toBe(0);
});

Then('erklären die Einstellungen dem Besucher {string}', async ({ besucher }, text: string) => {
	await besucher.sees(settingsEntries).toContain('Kategorien'); // the overview is shown
	await besucher.sees(settingsHint).toBe(text);
});

Then('erklärt die Übersicht dem Besucher {string}', async ({ besucher }, text: string) => {
	await besucher.sees(overviewHint).toBe(text);
});

// #1528: the Betrachter
When('der Besucher die Detailseite des Gebäudes {string} öffnet', async ({ besucher, seed }, building: string) => {
	await besucher.attemptsTo(openPage(`/buildings/${seed.idOf(building)}`));
});

When('der Besucher Dwello die Umbenennung des Gebäudes {string} direkt schickt, ohne eine Seite zu benutzen', async ({ besucher, seed }, building: string) => {
	await besucher.attemptsTo(renameBuildingThroughTheApi(seed.idOf(building)!));
});

Then('zeigt die Detailseite dem Besucher das Gebäude {string}', async ({ besucher, names }, building: string) => {
	await besucher.sees(pageTitle).toBe(names.get(building));
});

Then('bietet die Detailseite des Gebäudes dem Besucher nur {string} an', async ({ besucher }, action: string) => {
	await besucher.sees(pageTitle).not.toBeNull(); // the page is shown
	await besucher.sees(pageOffers).toEqual([action]);
});

Then('lehnt Dwello die Änderung ab, weil der Besucher die Rolle «Betrachter» hat', async ({ besucher }) => {
	await besucher.sees(apiAnswer).toEqual({ status: 403, code: 'VIEWER_READ_ONLY' });
});

Then('heisst das Gebäude {string} weiterhin so', async ({ besucher, seed, names }, building: string) => {
	await besucher.attemptsTo(openPage(`/buildings/${seed.idOf(building)}`));
	await besucher.sees(pageTitle).toBe(names.get(building));
});

When(
	'der Besucher auf der Detailseite der Abrechnung {int} von {string} das PDF herunterlädt',
	async ({ besucher, seed }, year: number, tenant: string) => {
		await besucher.attemptsTo(openStatementDetail(statementPath(seed, tenant, year)), downloadStatementPdf);
	}
);

Then('erhält der Besucher die Abrechnung als PDF', async ({ besucher }) => {
	await besucher.sees(downloadedFileName).toMatch(/\.pdf$/);
	await besucher.sees(downloadedFileHeader).toBe('%PDF-');
});
