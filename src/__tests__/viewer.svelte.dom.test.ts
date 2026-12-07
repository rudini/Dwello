import { afterEach, describe, expect, it, vi } from 'vitest';
import { readable } from 'svelte/store';

vi.mock('$app/navigation', () => ({ goto: vi.fn(), afterNavigate: vi.fn(), invalidateAll: vi.fn() }));
vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));
vi.mock('$app/stores', () => ({
	page: { subscribe: (run: (value: unknown) => void) => readable({ url: new URL('http://localhost/') }).subscribe(run) }
}));

import { flushSync, mount, unmount, type Component } from 'svelte';
import { READ_ONLY } from '$lib/ui/read-only';
import BuildingPage from '../routes/buildings/[id]/+page.svelte';
import TenantPage from '../routes/tenants/[id]/+page.svelte';
import OverviewPage from '../routes/config/+page.svelte';
import PdfAction from '../routes/statements/[id]/PdfAction.svelte';

// #1528: the pages as a Betrachter sees them: the root layout tells them, by context, that they only read
const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
	while (mounted.length) unmount(mounted.pop()!);
	document.body.innerHTML = '';
});
const showAs = (viewer: boolean, component: Component<never>, props: object) => {
	mounted.push(
		mount(component, { target: document.body, props: props as never, context: new Map([[READ_ONLY, () => viewer]]) })
	);
	flushSync();
};
// what the page offers to click: its buttons and links
const actions = () =>
	[...document.querySelectorAll('button, a')].map((element) => element.textContent!.replace(/\s+/g, ' ').trim());
// fields to enter something; a closed dialog's form has only hidden ones
const fields = () => document.querySelectorAll('input:not([type="hidden"]), select, textarea').length;

const building = {
	id: 'b1',
	name: 'Lindenhof',
	address: 'Testweg 1',
	postalCode: '8400',
	city: 'Winterthur',
	canton: 'ZH',
	apartmentCount: 0,
	occupiedCount: 0,
	vacantCount: 0,
	accountingPeriod: 'calendar',
	stockPeriods: {
		ended: { start: '2025-01-01', end: '2025-12-31' },
		next: { start: '2026-01-01', end: '2026-12-31' }
	}
};
const stock = { id: 's1', readingDate: '2025-12-31', amount: 1200, categoryId: 'k1', categoryName: 'Heizöl' };
const buildingPage = (viewer: boolean) =>
	showAs(viewer, BuildingPage as Component<never>, {
		data: { building, apartments: [], fuelStocks: [stock], heatingCategories: [{ id: 'k1', name: 'Heizöl' }] },
		form: null
	});

describe('Betrachter (#1528)', () => {
	it('sieht ein Gebäude mit seinem Tankbestand, aber nichts, womit er es ändert', () => {
		buildingPage(true);
		expect(document.body.textContent).toContain('Heizöl');
		expect(actions().filter((action) => !['Gebäude', 'Übersicht'].includes(action))).toEqual(['Rechnungen ansehen']);
		expect(fields()).toBe(0);
	});

	it('lässt einem Verwalter das Gebäude ändern', () => {
		buildingPage(false);
		expect(actions()).toEqual(expect.arrayContaining(['Bearbeiten', 'Löschen', 'Wohnung erfassen']));
		expect(fields()).toBeGreaterThan(0);
	});

	it('sieht einen Mieter ohne Bearbeiten, Löschen, Mietvertrag und Hochladen', () => {
		showAs(true, TenantPage as Component<never>, {
			data: {
				tenant: { id: 't1', firstName: 'Lea', lastName: 'Frei', language: 'de', correspondenceChannel: 'letter' },
				rental: null,
				contractHistory: [],
				documents: [],
				formerDocuments: null,
				demo: false,
				user: { role: 'viewer' }
			},
			form: null
		});
		expect(document.body.textContent).toContain('Lea Frei');
		expect(actions()).not.toEqual(expect.arrayContaining(['Bearbeiten']));
		expect(actions().some((action) => /Löschen|Mietvertrag|Hochladen|exportieren/.test(action))).toBe(false);
	});

	it('lädt das PDF einer Abrechnung herunter, statt eines zu erstellen', () => {
		showAs(true, PdfAction as Component<never>, { id: 'st1', generated: false });
		expect(actions()).toEqual(['PDF herunterladen']);
		expect(document.querySelector('a')!.getAttribute('href')).toBe('/statements/st1/pdf');
	});

	it('liest in den Einstellungen, was seine Rolle erlaubt', () => {
		showAs(true, OverviewPage as Component<never>, {
			data: { missing: { company: false, holder: false }, user: { role: 'viewer' }, demo: false },
			form: null
		});
		expect(document.querySelector('[data-testid="config-administrator-hint"]')!.textContent!.trim()).toBe(
			'Mit der Rolle «Betrachter» sehen Sie die Daten in Dwello und laden PDF herunter, ändern aber nichts. Brauchen Sie eine Änderung, wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat.'
		);
	});
});
