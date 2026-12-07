import { requireChanging } from '$lib/backend-error';
import { m } from '$lib/paraglide/messages';
import { error, fail, redirect, type Actions, type ServerLoad } from '@sveltejs/kit';
import { isDay } from '$lib/contract-status';
import type { Handover } from '../../../backend/src/db/schema';
import type { HandoverStart } from '../../../backend/src/api/handover';

/** The form fields of one item of an Übergabeprotokoll: its state, a defect's description and liability */
const entryKey = (room: string, item: string) => `${room}/${item}`;

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

// a defect needs its description, at Auszug its liability (Fachreview 1521-1 M-1)
function entryOf(
	form: FormData,
	start: HandoverStart,
	room: string,
	item: string,
	errors: Record<string, string>
) {
	const key = entryKey(room, item);
	const condition = form.get(`state:${key}`);
	if (condition === 'absent') return { room, item, condition };
	if (condition !== 'defect') return null; // «in Ordnung»
	const note = text(form, `note:${key}`);
	if (!note) errors[`note:${key}`] = m.handover_defect_note_required();
	if (start.kind === 'move_in') return { room, item, condition, note };
	const liability = form.get(`liability:${key}`);
	if (liability !== 'tenant' && liability !== 'wear') {
		errors[`liability:${key}`] = m.handover_liability_required();
		return { room, item, condition, note };
	}
	return { room, item, condition, note, liability };
}

/**
 * The protocol the form sends, for `POST /contracts/:id/handover`, and the errors by field name: every item not
 * «in Ordnung», the meter readings, the number of keys (empty: not counted), the remarks
 */
export function handoverBody(form: FormData, start: HandoverStart) {
	const errors: Record<string, string> = {};
	const handoverDate = text(form, 'handoverDate');
	if (!isDay(handoverDate)) errors.handoverDate = m.handover_day_invalid();
	const entries = start.rooms.flatMap((room) =>
		room.items
			.map((item) => entryOf(form, start, room.id, item, errors))
			.filter((entry) => entry !== null)
	);
	// a text field with a numeric keyboard (persona Marco 1521 P-1): empty is not counted, anything else a whole number
	const keys = text(form, 'keys') === '' ? null : Number(text(form, 'keys'));
	const counted = keys === null || (Number.isInteger(keys) && keys >= 0 && keys <= 999); // as the backend takes them
	if (!counted) errors.keys = m.handover_keys_invalid();
	const body = {
		kind: start.kind,
		handoverDate,
		present: text(form, 'present'),
		entries,
		meters: {
			electricity: text(form, 'electricity'),
			water: text(form, 'water'),
			heating: text(form, 'heating')
		},
		keys: counted ? keys : null,
		remarks: text(form, 'remarks')
	};
	return { body, errors };
}

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

// What the form starts with; an Auszug only once the contract has a Vertragsende
async function startOf(
	fetch: typeof globalThis.fetch,
	id: string,
	kind: Handover
): Promise<HandoverStart> {
	const response = await fetch(`${BACKEND_URL}/api/v1/contracts/${id}/handover/${kind}`);
	if (response.status === 404) error(404, m.contracts_not_found());
	if (!response.ok) error(response.status, m.contracts_load_failed());
	return response.json();
}

/** The pages of an Einzug and an Auszug (each its own address: the app takes only ids as parameters, #1377) */
export const handoverPage = (kind: Handover) => ({
	load: (async ({ params, fetch, locals }) => {
		requireChanging(locals); // #1528: the page makes a protocol
		return { contractId: params.id!, start: await startOf(fetch, params.id!, kind) };
	}) satisfies ServerLoad,
	actions: {
		// the PDF goes to the tenant's documents, where the landlord opens it to print
		create: async ({ params, fetch, request }) => {
			const start = await startOf(fetch, params.id!, kind);
			const { body, errors } = handoverBody(await request.formData(), start);
			if (Object.keys(errors).length > 0) return fail(400, { errors });
			const response = await fetch(`${BACKEND_URL}/api/v1/contracts/${params.id}/handover`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});
			// not made: the form keeps its entries and says so (an error, like a request without answer)
			if (!response.ok) error(response.status, m.handover_create_failed());
			redirect(303, `/tenants/${start.tenantId}`);
		}
	} satisfies Actions
});
