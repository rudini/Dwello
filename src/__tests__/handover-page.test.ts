import { describe, expect, it, vi } from 'vitest';
import { handoverPage } from '$lib/server/handover';
import moveOut from '../../tests/contracts/handover-start.json';

const answer = (status: number, body: unknown = {}) =>
	new Response(JSON.stringify(body), { status });
// the page of an Auszug, its backend answering in turn
function page(...answers: Response[]) {
	const fetch = vi.fn(async () => answers.shift()!);
	return { fetch, page: handoverPage('move_out') };
}
const create = (fetch: typeof globalThis.fetch, fields: Record<string, string>) => {
	const form = new FormData();
	for (const [name, value] of Object.entries({ handoverDate: '2026-03-31', ...fields }))
		form.append(name, value);
	const request = new Request('http://localhost/handover/c1/move-out?/create', {
		method: 'POST',
		body: form
	});
	return handoverPage('move_out').actions.create({ params: { id: 'c1' }, fetch, request } as never);
};

describe('Seite des Übergabeprotokolls', () => {
	it('beginnt mit dem Vorschlag des Backends zum Mietvertrag', async () => {
		const { fetch, page: p } = page(answer(200, moveOut));
		expect(await p.load({ params: { id: 'c1' }, fetch } as never)).toEqual({
			contractId: 'c1',
			start: moveOut
		});
		expect(fetch).toHaveBeenCalledWith(
			expect.stringMatching(/\/api\/v1\/contracts\/c1\/handover\/move_out$/)
		);
	});

	it('gibt es ohne Mietvertrag oder Vertragsende nicht, und meldet, wenn es nicht lädt', async () => {
		await expect(
			page(answer(404)).page.load({ params: { id: 'c1' }, fetch: page(answer(404)).fetch } as never)
		).rejects.toMatchObject({ status: 404 });
		const failing = page(answer(500));
		await expect(
			failing.page.load({ params: { id: 'c1' }, fetch: failing.fetch } as never)
		).rejects.toMatchObject({ status: 500 });
	});

	it('sendet das Protokoll und öffnet danach den Mieter', async () => {
		const fetch = vi.fn(async () => answer(201)).mockResolvedValueOnce(answer(200, moveOut));
		await expect(create(fetch, { present: 'Nina Roth', keys: '3' })).rejects.toMatchObject({
			status: 303,
			location: `/tenants/${moveOut.tenantId}`
		});
		expect(fetch).toHaveBeenLastCalledWith(
			expect.stringMatching(/\/contracts\/c1\/handover$/),
			expect.objectContaining({ method: 'POST' })
		);
		expect(
			JSON.parse((fetch.mock.lastCall as unknown as [string, RequestInit])[1].body as string)
		).toMatchObject({ kind: 'move_out', present: 'Nina Roth', keys: 3 });
	});

	it('sendet nichts, solange ein Mangel unvollständig ist', async () => {
		const fetch = vi.fn(async () => answer(200, moveOut));
		expect(
			await create(fetch, { 'state:kitchen/floor': 'defect', 'note:kitchen/floor': '' })
		).toMatchObject({
			status: 400,
			data: { errors: { 'note:kitchen/floor': 'Beschreiben Sie den Mangel.' } }
		});
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	it('meldet, dass das Protokoll nicht erstellt wurde, wenn das Backend es ablehnt', async () => {
		const fetch = vi.fn(async () => answer(500)).mockResolvedValueOnce(answer(200, moveOut));
		await expect(create(fetch, {})).rejects.toMatchObject({
			status: 500,
			body: { message: expect.stringContaining('nicht erstellt') }
		});
	});
});
