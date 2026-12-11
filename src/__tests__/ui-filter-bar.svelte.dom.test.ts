import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { reactiveProps } from './helpers/reactive-props.svelte';
import Field from '$lib/ui/Field.svelte';
import FilterBar from '$lib/ui/FilterBar.svelte';
import { helpBelowKey } from '$lib/ui/field';
import { click, show } from './helpers/dom';
import { markup } from './helpers/snippet';

vi.mock('$app/navigation', () => ({ goto: vi.fn(), afterNavigate: vi.fn() }));

const searchField = markup('<label>Suche <input name="search" /></label>');
const moreFilters = markup('<label>Gebäude <select name="building"></select></label>');
const more = () => document.querySelector<HTMLElement>('[data-testid="filter-bar-more"]')!;
const toggle = () => document.querySelector<HTMLElement>('[data-testid="filter-bar-toggle"]');

// #1622: one filter bar for all lists; on the phone the filters beside the search open behind «Filter»
describe('Filterleiste', () => {
	it('zeigt unter der breiten Ansicht nur die Suche, bis «Filter» die übrigen Filter öffnet', () => {
		show(FilterBar, { action: '/invoices', searchField, moreFilters });

		expect(more().className.split(' ')).toEqual(expect.arrayContaining(['hidden', '@lg:contents']));
		expect(toggle()!.textContent).toContain('Filter');
		expect(toggle()!.getAttribute('aria-expanded')).toBe('false');

		click(toggle()!);

		expect(more().className.split(' ')).not.toContain('hidden');
		expect(toggle()!.getAttribute('aria-expanded')).toBe('true');
	});

	it('zeigt die Filter ohne «Filter», solange einer gesetzt ist', () => {
		show(FilterBar, { action: '/invoices', chosen: ['b1'], searchField, moreFilters });

		expect(more().className.split(' ')).not.toContain('hidden');
		expect(toggle()).toBeNull();
	});

	it('lässt die Filter offen, wenn der letzte gesetzte Filter geleert wird', () => {
		const props = reactiveProps({ action: '/invoices', chosen: ['b1'], searchField, moreFilters });
		show(FilterBar, props);

		props.chosen = [''];
		flushSync();

		expect(more().className.split(' ')).not.toContain('hidden');
		expect(toggle()!.getAttribute('aria-expanded')).toBe('true');
	});

	it('ist das Suchformular der Liste, die Knöpfe nach den Feldern', () => {
		show(FilterBar, {
			action: '/invoices',
			searchField,
			moreFilters,
			buttons: markup('<button type="submit" data-testid="invoice-search-submit">Suchen</button>')
		});

		const form = document.querySelector('form')!;
		expect(form.getAttribute('role')).toBe('search');
		expect(form.getAttribute('aria-label')).toBe('Suche und Filter');
		expect(form.getAttribute('action')).toBe('/invoices');
		const submit = document.querySelector('[data-testid="invoice-search-submit"]')!;
		expect(more().compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('zeigt ohne Suche alle Filter und kein «Filter»', () => {
		show(FilterBar, { moreFilters });

		expect(more().className.split(' ')).not.toContain('hidden');
		expect(toggle()).toBeNull();
		expect(document.querySelector('form')!.getAttribute('role')).toBeNull();
	});
});

describe('Feld in einer Filterleiste', () => {
	let field: ReturnType<typeof mount> | undefined;
	afterEach(() => field && unmount(field));
	const help = (below: boolean) => {
		field = mount(Field, {
			target: document.body,
			props: {
				id: 'search',
				label: 'Suche',
				help: 'Name oder Adresse',
				children: markup('<input id="search" />')
			},
			context: new Map([[helpBelowKey, below]])
		});
		flushSync();
		return document.getElementById('search-help')!.className.split(' ');
	};

	it('zeigt den Hilfetext unter dem Feld, damit die Felder einer Zeile auf einer Linie stehen', () => {
		expect(help(true)).toContain('order-last');
	});

	it('zeigt den Hilfetext sonst über dem Feld', () => {
		expect(help(false)).not.toContain('order-last');
	});
});
