import { Text, Value, Visibility } from '../screenplay/questions';
import { handoverButton, handoverDay, handoverDefectNote, handoverPrevious } from '../targets/handover-protocol';
import { ITEMS, ROOMS } from '../tasks/handover-protocol';

export const proposedHandoverDay = Value.of(handoverDay);
export const handoverOffered = (kind: 'move_in' | 'move_out') => Visibility.of(handoverButton(kind));
export const recordedDefect = (room: string, item: string) => Value.of(handoverDefectNote(ROOMS[room], ITEMS[item]));
// #1523: what the Einzug form says about the move-out protocol of the previous tenant
export const previousMoveOut = Text.of(handoverPrevious);
