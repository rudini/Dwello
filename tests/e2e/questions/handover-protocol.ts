import { Value, Visibility } from '../screenplay/questions';
import { handoverButton, handoverDay, handoverDefectNote } from '../targets/handover-protocol';
import { ITEMS, ROOMS } from '../tasks/handover-protocol';

export const proposedHandoverDay = Value.of(handoverDay);
export const handoverOffered = (kind: 'move_in' | 'move_out') => Visibility.of(handoverButton(kind));
export const recordedDefect = (room: string, item: string) => Value.of(handoverDefectNote(ROOMS[room], ITEMS[item]));
