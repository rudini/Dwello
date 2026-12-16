import { fail } from '@sveltejs/kit';
import { unzipSync } from 'fflate';
import { backendMessage } from '$lib/backend-error';
import { m } from '$lib/paraglide/messages';
import type { Actions } from './$types';

const MAX_UNPACKED = 10 * 1024 * 1024;
const MAX_ENTRIES = 100;
const API = `${process.env.BACKEND_URL || 'http://localhost:3001'}/api/v1/statements/payment-import`;

// How many entries the ZIP's end record names (security audit): unpacking walks that many before it can refuse one; a
// ZIP64 record (count 0xffff or offset 0xffffffff) or none counts as too many
function entriesOf(bytes: Uint8Array) {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 65557); at--) {
		if (view.getUint32(at, true) !== 0x06054b50) continue;
		const zip64 =
			view.getUint16(at + 8, true) === 0xffff || view.getUint32(at + 16, true) === 0xffffffff;
		return zip64 ? Infinity : view.getUint16(at + 8, true);
	}
	return Infinity;
}

// The camt files of the upload as text: the file itself, or each XML file of a ZIP, as some banks deliver them; a ZIP
// that does not open sends none, and the backend says so (#1516). Kept in memory only (fach-review 1516-1, privacy)
function camtFiles(bytes: Uint8Array): string[] {
	const text = (data: Uint8Array) => new TextDecoder().decode(data);
	if (!(bytes[0] === 0x50 && bytes[1] === 0x4b)) return [text(bytes)];
	// at most 10 MB unpacked, all XML files together: a small ZIP must not fill the server's memory (Copilot review of
	// #1536); a stored entry is copied as long as it is, whatever it declares (security audit)
	let unpacked = 0;
	const camt = (file: { name: string; size: number; originalSize: number }) =>
		file.name.toLowerCase().endsWith('.xml') &&
		(unpacked += Math.max(file.size, file.originalSize)) <= MAX_UNPACKED;
	if (entriesOf(bytes) > MAX_ENTRIES) return [];
	try {
		const files = unzipSync(bytes, { filter: camt });
		return Object.values(files).map(text);
	} catch {
		return [];
	}
}

// per credit not assigned: a statement or «ignore»; «Später entscheiden» sends nothing (#1517)
const choicesOf = (form: FormData) =>
	Object.fromEntries(
		[...form.entries()]
			.filter(([name, value]) => name.startsWith('choice:') && value)
			.map(([name, value]) => [name.slice('choice:'.length), String(value)])
	);

// how many were taken over and ignored, and whether a part payment was; nothing chosen is refused (fach-review 1517-1 R7)
function takenOver(review: {
	recorded: number;
	ignoredNow: number;
	partNow: boolean;
	proposals?: unknown[];
}) {
	// with proposals on the page, «Übernehmen» is a choice too (fach-review 1590-1 V-1)
	if (!review.recorded && !review.ignoredNow)
		return fail(400, {
			error: review.proposals?.length
				? m.statements_import_nothing_chosen_proposal()
				: m.statements_import_nothing_chosen()
		});
	return { recorded: review.recorded, ignored: review.ignoredNow, part: review.partNow };
}

/** «Bankauszug hochladen»: reads the chosen file and proposes the payments; with `confirm` records them */
async function importBankStatement(
	fetch: typeof globalThis.fetch,
	request: Request,
	confirm: boolean
) {
	const form = await request.formData();
	const file = form.get('file');
	if (!(file instanceof File) || !file.size)
		return fail(400, { error: m.statements_import_file_missing() });
	const response = await fetch(API, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			files: camtFiles(new Uint8Array(await file.arrayBuffer())),
			confirm,
			choices: choicesOf(form)
		})
	});
	const body = await response.json().catch(() => null);
	if (!response.ok)
		return fail(response.status, {
			// failed while taking over, some payments may be recorded already (fach-review 1516-2 V-14)
			error:
				confirm && (!body?.code || body.code === 'BANK_STATEMENT_IMPORT_FAILED')
					? m.statements_import_confirm_failed()
					: backendMessage(body, m.backend_bank_statement_import_failed())
		});
	// the page shows the review as the backend gives it
	return confirm ? takenOver(body) : { review: body };
}

export const actions: Actions = {
	read: ({ fetch, request }) => importBankStatement(fetch, request, false),
	confirm: ({ fetch, request }) => importBankStatement(fetch, request, true)
};
