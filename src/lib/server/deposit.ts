import { m } from '$lib/paraglide/messages';
import { fail } from '@sveltejs/kit';
import { backendMessage } from '$lib/backend-error';
import { plainAmount } from '$lib/utils/format';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

// #1518: the Mietzinsdepot of a contract, recorded or changed, or removed when recorded by mistake
const send = (
	fetch: typeof globalThis.fetch,
	id: string,
	method: 'PUT' | 'DELETE',
	body?: object
) =>
	fetch(`${BACKEND_URL}/api/v1/contracts/${encodeURIComponent(id)}/deposit`, {
		method,
		headers: { 'Content-Type': 'application/json' },
		body: body && JSON.stringify(body)
	});

/** The form's Mietzinsdepot saved; a refusal with its code (a day before the payment, V-4) to show in the dialog */
export async function saveDeposit(fetch: typeof globalThis.fetch, id: string, form: FormData) {
	const text = (key: string) => String(form.get(key) ?? '').trim() || null;
	const response = await send(fetch, id, 'PUT', {
		amount: plainAmount(String(form.get('amount') ?? '')),
		bank: text('bank'),
		account: text('account'),
		paidOn: text('paidOn'),
		status: text('status') ?? 'held',
		statusOn: text('statusOn')
	});
	if (response.ok) return null;
	const body = await response.json().catch(() => null);
	return fail(response.status, {
		depositError: backendMessage(body?.code ? body : null, m.contracts_save_failed())
	});
}

export async function removeDeposit(fetch: typeof globalThis.fetch, id: string) {
	const response = await send(fetch, id, 'DELETE');
	return response.ok
		? null
		: fail(response.status, { depositRemoveError: m.contracts_save_failed() });
}
