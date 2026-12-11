import { describe, expect, it, vi } from 'vitest';
import { deleteCategory } from '$lib/server/category';
import { deleteDistributionKey } from '$lib/server/distribution-key';
import { markNewPdfSent } from '$lib/server/statement-actions';
import { invoicesInPeriod } from '$lib/server/statement-generation';
import { actions as documentActions } from '../routes/documents/+page.server';
import { actions as tenantActions } from '../routes/tenants/[id]/+page.server';
import { actions as contractActions } from '../routes/contracts/[id]/+page.server';

// #1496: an id from a form goes into a backend address, so «../» (with «?» or «#» to cut the rest) must never get there
const TRAVERSAL = ['../buildings', '../../config/iban?', 'x/../y#', '%2e%2e/users', ''];
const form = (fields: Record<string, string>) =>
	new Request('http://localhost/x', { method: 'POST', body: new URLSearchParams(fields) });

describe('Kennungen aus Formularen', () => {
	for (const id of TRAVERSAL) {
		describe(`«${id}»`, () => {
			const fetch = vi.fn();
			const refused = async (run: () => unknown) => {
				fetch.mockClear();
				await Promise.resolve(run()).catch(() => undefined);
				expect(fetch).not.toHaveBeenCalled();
			};

			it('löscht keine Kategorie', () => refused(() => deleteCategory(fetch, id)));
			it('löscht keinen Verteilschlüssel', () => refused(() => deleteDistributionKey(fetch, id)));
			it('markiert kein Dokument als versendet', () =>
				refused(() => documentActions.markSent({ request: form({ id }), fetch } as never)));
			it('markiert kein neues PDF als versendet', () => refused(() => markNewPdfSent(fetch, id)));
			it('ändert keinen anderen Mietvertrag', () =>
				refused(() =>
					tenantActions.checkDocuments({
						request: form({ contractId: id }),
						fetch,
						params: { id: 'a' }
					} as never)
				));
			it('liest keine andere Abrechnung als Entwurf', () =>
				refused(() =>
					contractActions.continueDeletingDraft({
						request: form({ statementId: id }),
						fetch,
						params: { id: '5e2b1b1e-6f1d-4b0e-9a64-0d3f0f0f0f0f' }
					} as never)
				));
		});
	}
});

describe('Anfragen mit Zeitraum', () => {
	it('kodiert den Zeitraum im Query-String', async () => {
		const fetch = vi.fn(async (_url: string) => Response.json([]));
		await invoicesInPeriod(fetch as never, {
			buildingIds: ['5e2b1b1e-6f1d-4b0e-9a64-0d3f0f0f0f0f'],
			periodStart: '2026-01-01&limit=all',
			periodEnd: '2026-12-31#',
			heatingProfileId: '',
			managementFeePercent: 0
		}).catch(() => undefined);

		const urls = fetch.mock.calls.map(([url]) => String(url));
		expect(urls.length).toBeGreaterThan(0);
		for (const url of urls.filter((url) => url.includes('periodStart'))) {
			expect(url).toContain('periodStart=2026-01-01%26limit%3Dall');
			expect(url).toContain('periodEnd=2026-12-31%23');
		}
	});
});
