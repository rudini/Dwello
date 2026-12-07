import { fail } from '@sveltejs/kit';
import { unzipSync } from 'fflate';
import { backendMessage, requireChanging } from '$lib/backend-error';
import { m } from '$lib/paraglide/messages';
import type { Actions, PageServerLoad } from './$types';

const MAX_UNPACKED = 10 * 1024 * 1024;
const API = `${process.env.BACKEND_URL || 'http://localhost:3001'}/api/v1/statements/payment-import`;

// The camt files of the upload as text: the file itself, or each XML file of a ZIP, as some banks deliver them; a ZIP
// that does not open sends none, and the backend says so (#1516). Kept in memory only (fach-review 1516-1, privacy)
function camtFiles(bytes: Uint8Array): string[] {
	const text = (data: Uint8Array) => new TextDecoder().decode(data);
	if (!(bytes[0] === 0x50 && bytes[1] === 0x4b)) return [text(bytes)];
	// at most 10 MB unpacked, all XML files together: a small ZIP must not fill the server's memory (Copilot review of #1536)
	let unpacked = 0;
	const camt = (file: { name: string; originalSize: number }) =>
		file.name.toLowerCase().endsWith('.xml') && (unpacked += file.originalSize) <= MAX_UNPACKED;
	try {
		const files = unzipSync(bytes, { filter: camt });
		return Object.values(files).map(text);
	} catch {
		return [];
	}
}

/** «Bankauszug hochladen»: reads the chosen file and proposes the payments; with `confirm` records them */
async function importBankStatement(
	fetch: typeof globalThis.fetch,
	request: Request,
	confirm: boolean
) {
	const file = (await request.formData()).get('file');
	if (!(file instanceof File) || !file.size)
		return fail(400, { error: m.statements_import_file_missing() });
	const response = await fetch(API, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ files: camtFiles(new Uint8Array(await file.arrayBuffer())), confirm })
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
	// the page shows the review as the backend gives it; here only whether a part payment was taken over
	const review = body as { proposals: { statementId: string; rest: string }[]; recorded?: number };
	// what each statement still owes after its last credit of the file (Copilot review of #1536)
	const rests = new Map(review.proposals.map((proposal) => [proposal.statementId, proposal.rest]));
	return confirm
		? {
				recorded: review.recorded ?? 0,
				part: [...rests.values()].some((rest) => rest !== '0.00')
			}
		: { review };
}

export const actions: Actions = {
	read: ({ fetch, request }) => importBankStatement(fetch, request, false),
	confirm: ({ fetch, request }) => importBankStatement(fetch, request, true)
};

// #1528: a page that only serves a change
export const load: PageServerLoad = ({ locals }) => requireChanging(locals);
