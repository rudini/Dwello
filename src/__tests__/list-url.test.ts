import { describe, it, expect } from 'vitest';
import { isListNavigation, listPageOf, listPageUrl, listSearchUrl } from '../lib/list-url';

describe('listSearchUrl', () => {
	// #682: the first page without «page» in the address, as the lists with a plain GET form
	it('keeps only filled filters and starts at the first page', () => {
		expect(listSearchUrl('/contracts', { search: 'Keller', building: '', status: 'ended' })).toBe(
			'/contracts?search=Keller&status=ended'
		);
	});

	it('opens the first page without filters', () => {
		expect(listSearchUrl('/tenants', { search: '', status: '' })).toBe('/tenants');
	});
});

describe('listPageUrl', () => {
	it('changes the page and keeps the filters', () => {
		expect(listPageUrl(new URL('http://localhost/invoices?buildingId=b1&page=1'), 3)).toBe(
			'/invoices?buildingId=b1&page=3'
		);
	});

	it('leads to the first page without «page» in the address', () => {
		expect(listPageUrl(new URL('http://localhost/invoices?buildingId=b1&page=2'), 1)).toBe(
			'/invoices?buildingId=b1'
		);
		expect(listPageUrl(new URL('http://localhost/invoices?page=2'), 1)).toBe('/invoices');
	});
});

describe('Suche in einer Liste', () => {
	const nav = (type: string, from: string | null, to: string) => ({
		type,
		from: from ? { url: new URL(from, 'http://localhost') } : null,
		to: { url: new URL(to, 'http://localhost') }
	});

	it('erkennt das Absenden der Filter, auch mit unveränderten Filtern', () => {
		expect(isListNavigation(nav('form', '/contracts', '/contracts?status=future'))).toBe(true);
		expect(
			isListNavigation(nav('form', '/contracts?status=future', '/contracts?status=future'))
		).toBe(true);
		expect(isListNavigation(nav('goto', '/invoices', '/invoices?search=Hauswart&page=1'))).toBe(
			true
		);
		expect(isListNavigation(nav('goto', '/apartments?status=vacant&page=1', '/apartments'))).toBe(
			true
		);
	});

	// #681: a page of the list, the reset link of an empty list, the browser's back and forward buttons
	it('erkennt jede andere Bewegung innerhalb der Liste', () => {
		expect(isListNavigation(nav('link', '/contracts', '/contracts?page=2'))).toBe(true);
		expect(isListNavigation(nav('link', '/apartments?search=x&page=1', '/apartments'))).toBe(true);
		expect(isListNavigation(nav('popstate', '/apartments', '/apartments?search=x&page=1'))).toBe(
			true
		);
	});

	it('lässt den Fokus beim ersten Laden und bei anderen Seiten', () => {
		expect(isListNavigation(nav('link', '/contracts/c1', '/contracts'))).toBe(false);
		expect(isListNavigation(nav('enter', null, '/contracts?status=future'))).toBe(false);
		expect(isListNavigation(nav('goto', '/invoices/i1', '/invoices'))).toBe(false);
		// a form action that leads back to its own page, e.g. after deleting
		expect(isListNavigation(nav('goto', '/config/categories', '/config/categories'))).toBe(false);
	});
});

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
		for (const query of ['?page=0&pageSize=0', '?page=-4&pageSize=-5', '?page=x&pageSize=y'])
			expect({ query, ...of(query) }).toEqual({ query, page: 1, pageSize: 20 });
	});
});
