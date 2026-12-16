import { ApiAnswer, Checked, Count, FocusedElement, FocusedText, HoldsFocus, Text, Value } from '../screenplay/questions';
import { question } from '../screenplay/actor';
import {
	changeRoleButton,
	confirmQuestion,
	errorHint,
	invitationLink,
	invitationRefusal,
	invitationTitle,
	lastAdministratorHint,
	newUserEmailHelp,
	selfMark,
	newInvitationButton,
	newUserRole,
	removeUserButton,
	settingsRoleHint,
	overviewRoleHint,
	userRoleChoice,
	pageActionNames,
	pageHeading,
	settingsEntryNames,
	trailLinks,
	userControls,
	userRole,
	userStatus
} from '../targets/users';

// #1527
export const roleOf = (email: string) => Text.of(userRole(email));
export const statusOf = (email: string) => Text.of(userStatus(email));
export const shownInvitationTitle = Text.of(invitationTitle);
export const shownInvitationLink = Text.of(invitationLink);
export const controlsOf = (email: string) => Count.of(userControls(email));
export const lastAdministratorText = (email: string) => Text.of(lastAdministratorHint(email));
export const selfMarkText = (email: string) => Text.of(selfMark(email));
export const emailHelpText = Text.of(newUserEmailHelp);
export const confirmationText = Text.of(confirmQuestion);
export const invitationRefusalText = Text.of(invitationRefusal);
export const errorPageHint = Text.of(errorHint);
export const settingsEntries = Text.ofAll(settingsEntryNames);
export const pageActions = Text.ofAll(pageActionNames);
export const pageTitle = Text.of(pageHeading);
export const settingsHint = Text.of(settingsRoleHint);
export const overviewHint = Text.of(overviewRoleHint);
// persona Sven (#1527): where the focus is after an action of the page, by its element and text
export const focusedPlace = FocusedElement;
export const focusedText = FocusedText;
// code review 1527-4 C-17: the button of that row, not the same button of another one
export const changeRoleFocused = (email: string) => HoldsFocus.of(changeRoleButton(email));
export const roleChoiceOf = (email: string) => Value.of(userRoleChoice(email));
export const newUserRoleChosen = (role: string) => Checked.of(newUserRole(role));
export const removeOffered = (email: string) => Count.of(removeUserButton(email));
export const newInvitationOffered = (email: string) => Count.of(newInvitationButton(email));
// #1528
export const apiAnswer = ApiAnswer;
/** What the page offers to do: its buttons and links, without its trail */
export const pageOffers = question('what the page offers to do', async (actor) => {
	const trail = await actor.answer(Text.ofAll(trailLinks));
	return (await actor.answer(pageActions)).filter((action) => !trail.includes(action));
});
