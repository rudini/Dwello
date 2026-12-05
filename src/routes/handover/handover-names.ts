import { m } from '$lib/paraglide/messages';
import type { HandoverItem, HandoverRoom } from '../../../backend/src/api/handover';

// The rooms and items of an Übergabeprotokoll in the UI language (Fachreview 1521-1 a); the PDF names them in the
// tenant's Sprache
const ROOMS: Record<Exclude<HandoverRoom['kind'], 'room'>, () => string> = {
	entrance: m.handover_room_entrance,
	kitchen: m.handover_room_kitchen,
	bathroom: m.handover_room_bathroom,
	balcony: m.handover_room_balcony,
	cellar: m.handover_room_cellar,
	general: m.handover_room_general
};

export const roomName = (room: Pick<HandoverRoom, 'kind' | 'number'>) =>
	room.kind === 'room' ? m.handover_room_numbered({ n: room.number ?? 1 }) : ROOMS[room.kind]();

export const ITEMS: Record<HandoverItem, () => string> = {
	walls: m.handover_item_walls,
	floor: m.handover_item_floor,
	windows: m.handover_item_windows,
	doors: m.handover_item_doors,
	electrics: m.handover_item_electrics,
	stove: m.handover_item_stove,
	fridge: m.handover_item_fridge,
	dishwasher: m.handover_item_dishwasher,
	hood: m.handover_item_hood,
	sink: m.handover_item_sink,
	worktop: m.handover_item_worktop,
	cupboards: m.handover_item_cupboards,
	washbasin: m.handover_item_washbasin,
	toilet: m.handover_item_toilet,
	shower: m.handover_item_shower,
	taps: m.handover_item_taps,
	mirror_cabinet: m.handover_item_mirror_cabinet,
	railing: m.handover_item_railing,
	cleaning: m.handover_item_cleaning,
	letterbox: m.handover_item_letterbox
};
