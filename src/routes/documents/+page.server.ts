import { fail } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { isUuid } from '$lib/server/uuid';
import { backendMessage } from '$lib/backend-error';
import { loadDocuments, localTitle } from '$lib/server/documents';
import { toTenantChoice } from '$lib/server/tenant';
import type { Actions, PageServerLoad } from './$types';

const BACKEND = `${process.env.BACKEND_URL || 'http://localhost:3001'}/api/v1`;
const API = `${BACKEND}/documents`;

// the choice of the filter «Mieter» (#677): every tenant, by name as the backend sorts them; without it only «Alle Mieter»
async function loadTenantChoices(fetch: typeof globalThis.fetch) {
	const response = await fetch(`${BACKEND}/tenants?limit=all`);
	return response.ok ? ((await response.json()).tenants ?? []).map(toTenantChoice) : [];
}

export const load: PageServerLoad = async ({ fetch, url }) => {
	const status = url.searchParams.get('status') === 'to_send' ? 'to_send' : null;
	const tenantId = url.searchParams.get('tenant') || null;
	const query = new URLSearchParams();
	if (status) query.set('status', status);
	if (tenantId) query.set('tenantId', tenantId);
	const [documents, tenants] = await Promise.all([
		loadDocuments(fetch, query.toString()),
		loadTenantChoices(fetch)
	]);
	return { documents, status, tenantId, tenants };
};

export const actions: Actions = {
	// The letter goes to the post today: remade with today's date (#193), it is named so its new PDF is printed now
	markSent: async ({ request, fetch }) => {
		const id = String((await request.formData()).get('id'));
		if (!isUuid(id)) return fail(404, { actionError: m.documents_update_failed() });
		const response = await fetch(`${API}/${id}/sent`, { method: 'PUT' });
		if (!response.ok) {
			// only a code the UI knows, never the backend's own text
			const { code } = await response.json().catch(() => ({}));
			return fail(response.status, { actionError: backendMessage({ code }, m.documents_update_failed()) });
		}
		const sent = await response.json();
		// the new PDF of a statement keeps its date and Zahlungsfrist: its notice says so (Fachreview 534-2 V-1)
		return { sent: { id, title: localTitle(sent), tenantName: sent.tenantName as string, newPdf: sent.type === 'new_pdf' } };
	}
};
