import { target } from '../screenplay/target';

// #1527: the page «Benutzer» under «Einstellungen», and the page of an Einladungslink
type Page = Parameters<Parameters<typeof target>[1]>[0];

export const usersLink = target('Link zu den Benutzern', (page) => page.getByTestId('quick-link-users').getByRole('link'));
export const newUserEmail = target('E-Mail-Adresse des neuen Benutzers', (page) => page.getByTestId('users-email-input'));
export const newUserRole = (role: string) => target(`Rolle ${role} des neuen Benutzers`, (page) => page.getByTestId(`users-role-${role}`));
export const addUserButton = target('Benutzer hinzufügen', (page) => page.getByTestId('users-add-button'));
export const invitationTitle = target('Titel des Einladungslinks', (page) => page.getByTestId('users-link-title'));
export const invitationLink = target('Einladungslink', (page) => page.getByTestId('users-link-value'));

const row = (email: string) => (page: Page) =>
	page.getByTestId('user-row').filter({ has: page.getByTestId('user-email').getByText(email, { exact: true }) });
const inRow = (email: string, testid: string, name: string) =>
	target(`${name} von ${email}`, (page) => row(email)(page).getByTestId(testid));
export const userRole = (email: string) => inRow(email, 'user-role', 'Rolle');
export const userStatus = (email: string) => inRow(email, 'user-status', 'Status');
export const userRoleChoice = (email: string) => inRow(email, 'user-role-select', 'Auswahl der Rolle');
export const changeRoleButton = (email: string) => inRow(email, 'user-change-role', 'Rolle ändern');
export const toggleActiveButton = (email: string) => inRow(email, 'user-toggle-active', 'Deaktivieren oder wieder aktivieren');
export const newInvitationButton = (email: string) => inRow(email, 'user-new-link', 'Neuen Einladungslink erstellen');
export const removeUserButton = (email: string) => inRow(email, 'user-remove', 'Benutzer entfernen');
export const confirmRemoveButton = target('Entfernen bestätigen', (page) => page.getByTestId('users-remove-confirm'));
export const userControls = (email: string) =>
	target(`Knöpfe und Auswahl von ${email}`, (page) => row(email)(page).locator('button, select'));
export const selfMark = (email: string) => inRow(email, 'user-self', 'Kennzeichen der eigenen Zeile');
export const newUserEmailHelp = target('Hilfe zur E-Mail-Adresse', (page) => page.getByTestId('users-email-help'));
export const lastAdministratorHint = (email: string) => inRow(email, 'user-last-admin', 'Hinweis zum letzten Administrator');
export const confirmQuestion = target('Frage der Bestätigung', (page) => page.getByRole('dialog').getByTestId('users-confirm-message'));

export const invitationPassword = target('Passwort', (page) => page.getByTestId('invite-password-input'));
export const invitationRepeat = target('Passwort wiederholen', (page) => page.getByTestId('invite-repeat-input'));
export const setPasswordButton = target('Passwort festlegen', (page) => page.getByTestId('invite-submit'));
export const invitationSignIn = target('Zur Anmeldung beim Einladungslink', (page) => page.getByTestId('invite-sign-in'));
export const invitationRefusal = target('Hinweis beim Einladungslink', (page) => page.getByTestId('invite-invalid'));

export const errorHint = target('Hinweis der Fehlerseite', (page) => page.getByTestId('error-hint'));
export const settingsEntryNames = target('Einträge der Einstellungen', (page) =>
	page.getByTestId('config-page').getByTestId('settings-entry-name')
);
export const pageActionNames = target('Knöpfe und Links der Seite', (page) =>
	page.getByRole('main').getByRole('button').or(page.getByRole('main').getByRole('link'))
);
// #1528: the trail back to the pages above, which is no action of the page
export const trailLinks = target('Brotkrumen der Seite', (page) => page.getByTestId('breadcrumb-link'));
export const settingsRoleHint = target('Hinweis zu den Einstellungen der Administratoren', (page) =>
	page.getByTestId('config-administrator-hint')
);
export const overviewRoleHint = target('Hinweis zur Rolle auf der Übersicht', (page) =>
	page.getByTestId('dashboard-viewer-hint')
);
export const pageHeading = target('Titel der Seite', (page) => page.getByRole('heading', { level: 1 }));
