import { target } from '../screenplay/target';

// #1521: the Übergabeprotokoll, from the contract page to its form
export const handoverButton = (kind: 'move_in' | 'move_out') =>
	target(`Übergabeprotokoll ${kind === 'move_in' ? 'Einzug' : 'Auszug'}`, (page) =>
		page.getByTestId(`contract-handover-${kind === 'move_in' ? 'move-in' : 'move-out'}`)
	);
export const handoverDay = target('Übergabetag', (page) => page.getByTestId('handover-day-input'));
export const handoverItemState = (room: string, item: string, state: 'defect' | 'absent') =>
	target(`Zustand ${room} ${item}`, (page) => page.getByTestId(`handover-${room}-${item}-state-${state}`));
export const handoverDefectNote = (room: string, item: string) =>
	target(`Mangel ${room} ${item}`, (page) => page.getByTestId(`handover-${room}-${item}-note`));
export const handoverLiability = (room: string, item: string, liability: 'tenant' | 'wear') =>
	target(`Haftung ${room} ${item}`, (page) => page.getByTestId(`handover-${room}-${item}-liability-${liability}`));
export const handoverMeter = (meter: string) => target(`Zählerstand ${meter}`, (page) => page.getByTestId(`handover-meter-${meter}`));
export const handoverKeys = target('Übergebene Schlüssel', (page) => page.getByTestId('handover-keys-input'));
export const handoverCreateButton = target('Protokoll erstellen', (page) => page.getByTestId('handover-create-button'));
// #1523: the Auszugsprotokoll of the previous tenant, on the Einzug form
export const handoverPrevious = target('Auszugsprotokoll des Vormieters', (page) => page.getByTestId('handover-previous'));
export const handoverPreviousLink = target('Auszugsprotokoll des Vormieters herunterladen', (page) =>
	page.getByTestId('handover-previous-link')
);
