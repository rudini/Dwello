import { zipSync } from 'fflate';
import { pdfFileName, pdfRefusal } from '$lib/server/statement';
import { isUuidList } from '$lib/server/uuid';
import type { RequestHandler } from './$types';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

const MAX_STATEMENTS = 100;

/** The PDFs of an Abrechnungslauf's statements (?ids=) as one ZIP, named after its period (#356) */
export const GET: RequestHandler = async ({ fetch, url, request }) => {
	const files: Record<string, Uint8Array> = {};
	const ids = (url.searchParams.get('ids') ?? '').split(',').filter(Boolean);
	// #1508: every PDF is held in memory, so a run has a bound; #1496: an id is a UUID, never another path
	if (!isUuidList(ids, MAX_STATEMENTS)) return pdfRefusal(request, { code: 'STATEMENT_NOT_FOUND' });
	try {
		for (const id of ids) {
			// the backend makes a missing PDF first
			const response = await fetch(
				`${BACKEND_URL}/api/v1/statements/${encodeURIComponent(id)}/pdf`
			);
			if (!response.ok) return pdfRefusal(request, await response.json().catch(() => null));
			files[pdfFileName(response.headers)] = new Uint8Array(await response.arrayBuffer());
		}
	} catch (error) {
		console.error('ZIP download error:', error);
		return pdfRefusal(request, null);
	}
	// PDFs are compressed already: stored as they are
	const period = `${url.searchParams.get('periodStart')}-${url.searchParams.get('periodEnd')}`;
	return new Response(zipSync(files, { level: 0 }), {
		headers: {
			'Content-Type': 'application/zip',
			'Content-Disposition': `attachment; filename="NK-${period.replace(/[^\w-]/g, '')}.zip"`
		}
	});
};
