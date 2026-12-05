import { Count, Text } from '../screenplay/questions';
import {
	confirmQuestion,
	errorHint,
	invitationLink,
	invitationRefusal,
	invitationTitle,
	lastAdministratorHint,
	pageActionNames,
	pageHeading,
	settingsEntryNames,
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
export const confirmationText = Text.of(confirmQuestion);
export const invitationRefusalText = Text.of(invitationRefusal);
export const errorPageHint = Text.of(errorHint);
export const settingsEntries = Text.ofAll(settingsEntryNames);
export const pageActions = Text.ofAll(pageActionNames);
export const pageTitle = Text.of(pageHeading);
