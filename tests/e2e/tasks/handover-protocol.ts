import type { Activity } from '../screenplay/actor';
import { Check, Click, DownloadFrom, Enter, FailRequests } from '../screenplay/interactions';
import {
	handoverButton,
	handoverCreateButton,
	handoverDefectNote,
	handoverItemState,
	handoverKeys,
	handoverLiability,
	handoverMeter,
	handoverPreviousLink
} from '../targets/handover-protocol';

// the rooms, items and meters as the form names them (Fachreview 1521-1 a), by their keys
export const ROOMS: Record<string, string> = { Küche: 'kitchen', 'Zimmer 1': 'room-1', 'Bad und WC': 'bathroom' };
export const ITEMS: Record<string, string> = { Boden: 'floor', 'Wände und Decke': 'walls' };
const METERS: Record<string, string> = { Strom: 'electricity', Wasser: 'water', Heizung: 'heating' };

export const startHandover = (kind: 'move_in' | 'move_out') => Click.on(handoverButton(kind));

export const recordDefect =
	(room: string, item: string, note: string, liability?: 'tenant' | 'wear'): Activity =>
	(actor) =>
		actor.attemptsTo(
			Check.the(handoverItemState(ROOMS[room], ITEMS[item], 'defect')),
			Enter.theValue(note).into(handoverDefectNote(ROOMS[room], ITEMS[item])),
			...(liability ? [Check.the(handoverLiability(ROOMS[room], ITEMS[item], liability))] : [])
		);

export const recordMeter = (meter: string, reading: string) => Enter.theValue(reading).into(handoverMeter(METERS[meter]));
export const recordKeys = (count: string) => Enter.theValue(count).into(handoverKeys);
export const createHandover = Click.on(handoverCreateButton);
// the page's form action that makes the protocol answers with an error
export const handoverFails = (contractId: string, kind: 'move_in' | 'move_out') =>
	FailRequests.to(`/handover/${contractId}/${kind === 'move_in' ? 'move-in' : 'move-out'}`, { '/create': '' });
// #1523: the previous tenant's move-out protocol, from the Einzug form
export const openPreviousMoveOut = DownloadFrom(handoverPreviousLink);
