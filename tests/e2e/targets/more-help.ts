import { target } from '../screenplay/target';

// #1627: the rest of a long help text stands behind «Mehr dazu»
export const moreHelp = (testid: string) => target(`«Mehr dazu» ${testid}`, (page) => page.getByTestId(testid));
export const moreHelpLabel = (testid: string) =>
	target(`Titel von «Mehr dazu» ${testid}`, (page) => page.getByTestId(`${testid}-label`));
export const helpStart = (testid: string) => target(`Anfang der Hilfe ${testid}`, (page) => page.getByTestId(testid));

// The legend of the Mietstatus: its heading opens it
export const STATUS_LEGEND = 'apartment-status-legend-more';
export const legendTerms = target('Mietstatus der Legende', (page) => page.getByTestId(STATUS_LEGEND).getByRole('term'));
export const legendExplanations = target('Erklärungen der Legende', (page) =>
	page.getByTestId(STATUS_LEGEND).getByRole('definition')
);
export const firstLegendExplanation = target('Erste Erklärung der Legende', (page) =>
	page.getByTestId(STATUS_LEGEND).getByRole('definition').first()
);
export const legendSentence = (text: string, exact = false) =>
	target(`Satz der Legende «${text}»`, (page) => page.getByTestId(STATUS_LEGEND).getByText(text, { exact }));
