import { Text, Value } from '../screenplay/questions';
import {
	cpiBaseSelect,
	rentBasisHelp,
	rentBasisMissing,
	shownCpi,
	shownReferenceRate,
	shownRentFixedOn
} from '../targets/rent-basis';

export const rentBasisHelpText = Text.of(rentBasisHelp);
export const chosenCpiBase = Value.chosenIn(cpiBaseSelect);
export const rentBasisMissingText = Text.of(rentBasisMissing);

/** What the contract shows for each row of the rent basis, by the row's name in the scenario */
export const shownRentBasis = {
	Referenzzinssatz: Text.of(shownReferenceRate),
	'Landesindex der Konsumentenpreise': Text.of(shownCpi),
	'Letzte Mietzinsfestsetzung': Text.of(shownRentFixedOn)
} as const;
