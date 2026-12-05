import { target } from '../screenplay/target';

// «Mietzinsgrundlage» in the contract form and on the contract (#1524)
export const rentBasisHelp = target('Hilfe zur Mietzinsgrundlage', (page) => page.getByTestId('rent-basis-help'));
export const referenceRateInput = target('Referenzzinssatz', (page) => page.getByTestId('rent-basis-rate-input'));
export const cpiInput = target('Landesindex der Konsumentenpreise', (page) => page.getByTestId('rent-basis-cpi-input'));
export const cpiMonthInput = target('Monat des Landesindex', (page) => page.getByTestId('rent-basis-cpi-month-input'));
export const cpiBaseSelect = target('Basis des Landesindex', (page) => page.getByTestId('rent-basis-cpi-base-select'));
export const rentFixedOnInput = target('Letzte Mietzinsfestsetzung', (page) => page.getByTestId('rent-basis-fixed-on-input'));

export const shownReferenceRate = target('Referenzzinssatz des Mietvertrags', (page) => page.getByTestId('contract-reference-rate'));
export const shownCpi = target('Landesindex des Mietvertrags', (page) => page.getByTestId('contract-cpi'));
export const shownRentFixedOn = target('Letzte Mietzinsfestsetzung des Mietvertrags', (page) =>
	page.getByTestId('contract-rent-fixed-on')
);
export const rentBasisMissing = target('Hinweis auf die fehlende Mietzinsgrundlage', (page) =>
	page.getByTestId('contract-rent-basis-missing')
);
