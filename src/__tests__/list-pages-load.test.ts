import { describe, expect, it } from 'vitest';
import { load as apartments } from '../routes/apartments/+page.server';
import { load as buildings } from '../routes/buildings/+page.server';
import { load as contracts } from '../routes/contracts/+page.server';
import { load as invoices } from '../routes/invoices/+page.server';
import { load as tenants } from '../routes/tenants/+page.server';

// Code review C-2: every list takes page and size from the address within bounds, not as written there
describe('Seite und Grösse jeder Liste', () => {
	const lists = { apartments, buildings, contracts, invoices, tenants };

	for (const [list, load] of Object.entries(lists))
		it(`fragt bei «${list}» nie mehr als 100 Zeilen und keine Seite vor der ersten ab`, async () => {
			const urls: string[] = [];
			const fetch = (async (url: string) => (
				urls.push(url),
				Response.json({})
			)) as typeof globalThis.fetch;
			await (load as (event: never) => Promise<unknown>)({
				url: new URL(`http://localhost/${list}?page=-3&pageSize=100000`),
				fetch
			} as never);
			expect(urls.find((url) => url.includes(`/api/v1/${list}?`))).toMatch(/limit=100&offset=0/);
		});
});
