import { describe, expect, it } from 'bun:test';
import { handoverRooms } from '../services/handover-rooms';

// Fachreview 1521-1 V-2: the rooms and items landlords forget, the numbered Zimmer from the Zimmeranzahl
describe('Standardräume des Übergabeprotokolls', () => {
	it('zählt bei 3.5 Zimmern die Zimmer 1 bis 3 zwischen Bad und Balkon', () => {
		expect(handoverRooms(3.5).map((room) => room.id)).toEqual([
			'entrance', 'kitchen', 'bathroom', 'room-1', 'room-2', 'room-3', 'balcony', 'cellar', 'general'
		]);
	});

	it('hat bei 1 und 1.5 Zimmern ein Zimmer', () => {
		for (const rooms of [1, 1.5]) expect(handoverRooms(rooms).filter((room) => room.number)).toEqual([expect.objectContaining({ id: 'room-1', number: 1 })]);
	});

	it('prüft in Küche und Bad die Geräte und Armaturen, in der ganzen Wohnung Reinigung und Briefkasten', () => {
		const items = Object.fromEntries(handoverRooms(2).map((room) => [room.id, room.items]));
		expect(items.kitchen).toEqual(['walls', 'floor', 'windows', 'doors', 'electrics', 'stove', 'fridge', 'dishwasher', 'hood', 'sink', 'worktop', 'cupboards']);
		expect(items.bathroom).toEqual(['walls', 'floor', 'windows', 'doors', 'electrics', 'washbasin', 'toilet', 'shower', 'taps', 'mirror_cabinet']);
		expect(items['room-2']).toEqual(['walls', 'floor', 'windows', 'doors', 'electrics']);
		expect(items.balcony).toEqual(['floor', 'railing']);
		expect(items.cellar).toEqual(['walls', 'floor', 'doors']);
		expect(items.general).toEqual(['cleaning', 'letterbox']);
	});
});
