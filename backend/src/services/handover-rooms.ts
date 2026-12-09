/**
 * The rooms of an Übergabeprotokoll and the items checked in each (#1521, Fachreview 1521-1 V-2): the numbered Zimmer
 * are the Zimmeranzahl rounded down, the half room belongs to Küche or Korridor
 */

const BASIC = ['walls', 'floor', 'windows', 'doors', 'electrics'] as const;
const KITCHEN = ['stove', 'fridge', 'dishwasher', 'hood', 'sink', 'worktop', 'cupboards'] as const;
const BATHROOM = ['washbasin', 'toilet', 'shower', 'taps', 'mirror_cabinet'] as const;

export type HandoverItem = (typeof BASIC)[number] | (typeof KITCHEN)[number] | (typeof BATHROOM)[number] | 'railing' | 'cleaning' | 'letterbox';
export type HandoverRoomKind = 'entrance' | 'kitchen' | 'bathroom' | 'room' | 'balcony' | 'cellar' | 'general';
export interface HandoverRoom {
	id: string; // the kind, a numbered Zimmer as room-<n>
	kind: HandoverRoomKind;
	number?: number;
	items: HandoverItem[];
}

const room = (kind: HandoverRoomKind, items: readonly HandoverItem[]): HandoverRoom => ({ id: kind, kind, items: [...items] });

export function handoverRooms(rooms: number): HandoverRoom[] {
	const numbered = Array.from({ length: Math.max(1, Math.floor(rooms)) }, (_, i) => ({
		id: `room-${i + 1}`,
		kind: 'room' as const,
		number: i + 1,
		items: [...BASIC]
	}));
	return [
		room('entrance', BASIC),
		room('kitchen', [...BASIC, ...KITCHEN]),
		room('bathroom', [...BASIC, ...BATHROOM]),
		...numbered,
		room('balcony', ['floor', 'railing']),
		room('cellar', ['walls', 'floor', 'doors']),
		room('general', ['cleaning', 'letterbox'])
	];
}
