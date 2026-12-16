import { describe, it, expect } from 'vitest';
import { listPageOf } from '../lib/server/list-page';

// The address names page and size of a list; the backend gets no more than 100 rows and no page before the first
describe('Seite und Grösse einer Liste aus der Adresse', () => {
	const of = (query: string) => listPageOf(new URL(`http://localhost/invoices${query}`), 20);

	it('nimmt die Grösse der Liste ohne Angabe', () => {
		expect(of('')).toEqual({ page: 1, pageSize: 20 });
		expect(of('?page=3&pageSize=1')).toEqual({ page: 3, pageSize: 1 });
	});

	it('begrenzt Seite und Grösse', () => {
		expect(of('?pageSize=100000')).toEqual({ page: 1, pageSize: 100 });
		// code review C-1: a page of many digits would ask for an offset like 1e+20
		expect(of('?page=99999999999999999999')).toEqual({ page: 100000, pageSize: 20 });
		for (const query of ['?page=0&pageSize=0', '?page=x&pageSize=y'])
			expect({ query, ...of(query) }).toEqual({ query, page: 1, pageSize: 20 });
		expect(of('?page=-4&pageSize=-5')).toEqual({ page: 1, pageSize: 1 });
	});
});
