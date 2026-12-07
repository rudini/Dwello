import type { Activity } from '../screenplay/actor';
import { Click, Enter, Navigate, Select, SendToTheApi, Wait } from '../screenplay/interactions';
import { signInWithPassword } from './authentication';
import {
	addUserButton,
	changeRoleButton,
	invitationPassword,
	invitationRepeat,
	newInvitationButton,
	confirmRemoveButton,
	removeUserButton,
	newUserEmail,
	invitationSignIn,
	newUserRole,
	setPasswordButton,
	toggleActiveButton,
	userRoleChoice,
	usersLink
} from '../targets/users';

// #1527: the roles as the page names them
const ROLES: Record<string, string> = { Administrator: 'administrator', Verwalter: 'manager', Betrachter: 'viewer' };

export const openUsers = Click.on(usersLink);
export const goToUsers = Navigate.to('/config/users');
export const addUser = (email: string, role: string): Activity => (actor) =>
	actor.attemptsTo(Enter.theValue(email).into(newUserEmail), Click.on(newUserRole(ROLES[role])), Click.on(addUserButton));
export const giveRole = (email: string, role: string): Activity => (actor) =>
	actor.attemptsTo(Select.option(ROLES[role]).from(userRoleChoice(email)), Click.on(changeRoleButton(email)));
export const toggleActive = (email: string) => Click.on(toggleActiveButton(email));
export const createInvitation = (email: string) => Click.on(newInvitationButton(email));
// #1533
export const startRemoving = (email: string) => Click.on(removeUserButton(email));
export const confirmRemoving = Click.on(confirmRemoveButton);
export const signInFromInvitation = Click.on(invitationSignIn);
export const openInvitation = (token: string) => Navigate.to(`/invite?token=${encodeURIComponent(token)}`);
/** Signed in with the password and left the sign-in page, before the next step opens another one */
export const signedInWithPassword = (email: string, password: string): Activity => (actor) =>
	actor.attemptsTo(
		Navigate.to('/login'),
		signInWithPassword(email, password),
		Wait.forUrl((url) => url.pathname !== '/login')
	);
export const setPassword = (password: string): Activity => (actor) =>
	actor.attemptsTo(
		Enter.theValue(password).into(invitationPassword),
		Enter.theValue(password).into(invitationRepeat),
		Click.on(setPasswordButton)
	);
// #1528: a Betrachter renames a building through the web app's API, past the page that offers no such control
export const renameBuildingThroughTheApi = (buildingId: string) =>
	SendToTheApi('PUT', `/api/buildings/${buildingId}`, { name: 'Umbenannt' });
