import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readable } from 'svelte/store';

let url = new URL('http://localhost/buildings');
vi.mock('$app/navigation', () => ({ goto: vi.fn(), afterNavigate: vi.fn() }));
vi.mock('$app/forms', () => ({ enhance: () => ({ destroy() {} }) }));
vi.mock('$app/stores', () => ({
	page: { subscribe: (run: (value: unknown) => void) => readable({ url }).subscribe(run) }
}));

import { goto } from '$app/navigation';
import BuildingsPage from '../routes/buildings/+page.svelte';
import BuildingPage from '../routes/buildings/[id]/+page.svelte';
import NewBuildingPage from '../routes/buildings/new/+page.svelte';
import EditBuildingPage from '../routes/buildings/[id]/edit/+page.svelte';
import { byTestId, click, fireEvent, show } from './helpers/dom';

const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';
const building = (overrides: Record<string, unknown> = {}) => ({
	id: 'b1',
	name: 'Lindenhof',
	address: 'Testweg 1',
	postalCode: '8400',
	city: 'Winterthur',
	canton: 'ZH',
	buildingType: 'Mehrfamilienhaus',
	yearBuilt: 1985,
	apartmentCount: 4,
	occupiedCount: 3,
	vacantCount: 1,
	accountingPeriod: 'calendar',
	stockPeriods: {
		ended: { start: '2025-01-01', end: '2025-12-31' },
		next: { start: '2026-01-01', end: '2026-12-31' }
	},
	...overrides
});
const list = (buildings: ReturnType<typeof building>[], total = buildings.length, page = 1) =>
	show(BuildingsPage, { data: { buildings, total, page, pageSize: 10 } } as never);

beforeEach(() => {
	url = new URL('http://localhost/buildings');
	vi.mocked(goto).mockClear();
});

describe('Gebäudeliste', () => {
	// After a search the focus moves here, so the number of results is read out
	it('nennt die Treffer in einer Überschrift, die den Fokus nach der Suche nimmt', () => {
		list([building()]);
		const results = document.querySelector<HTMLElement>('[data-results]')!;
		expect(results.textContent!.replace(/\s+/g, ' ').trim()).toBe('1 Gebäude');
		expect(results.tabIndex).toBe(-1);
	});
	// #682: as the apartments (#670), over several pages the heading names the buildings shown and the page
	it('nennt über mehreren Seiten oben die gezeigten Gebäude und die Seite', () => {
		list(
			Array.from({ length: 10 }, (_, i) => building({ id: `b${i}` })),
			11
		);
		expect(document.querySelector('[data-results]')!.textContent!.trim()).toBe(
			'Gebäude 1–10 von 11, Seite 1 von 2'
		);
	});

	it('nennt auf einer Seite mit nur einem Gebäude dieses in der Einzahl', () => {
		list([building()], 11, 2);
		expect(document.querySelector('[data-results]')!.textContent!.trim()).toBe(
			'Gebäude 11 von 11, Seite 2 von 2'
		);
	});

	it('nennt Seite, Anzahl und den einen Hauptschritt', () => {
		list([building()]);
		expect(document.querySelector('h1')!.textContent).toBe('Gebäude');
		expect(text()).not.toContain('1 Gebäude in Ihrer Verwaltung'); // the count is only in the results heading
		expect(text()).toContain('Ihre Gebäude mit Adresse und Wohnungen');
		const add = byTestId('building-new-button')!;
		expect(add.getAttribute('href')).toBe('/buildings/new');
		expect(add.textContent).toContain('Gebäude erfassen');
	});

	it('macht die ganze Karte zum Link mit dem Namen als Linktext', () => {
		list([building()]);
		const card = byTestId('building-card-b1')!;
		const open = card.querySelector('h3 a')!; // #682: an entry under the h2 that counts them
		expect(open.textContent!.trim()).toBe('Lindenhof');
		expect(open.getAttribute('href')).toBe('/buildings/b1');
		const words = card.textContent!.replace(/\s+/g, ' ');
		expect(words).toContain('Testweg 1, 8400 Winterthur');
		expect(words).toContain('4 Wohnungen');
		expect(words).toContain('3 vermietet');
		expect(words).toContain('1 leer');
		expect(words).not.toContain('vermietet ab');
		expect(words).toContain('Baujahr 1985');
		expect(words).not.toContain('3/4');
	});

	// F-4 (#58): «vermietet ab», wie in der Übersicht
	it('zählt alle Wohnungen, auch künftig vermietete und gesperrte', () => {
		list([
			building({ apartmentCount: 6, occupiedCount: 3, reletStarts: ['2099-11-01'], reservedCount: 1 })
		]);
		const words = byTestId('building-card-b1')!.textContent!.replace(/\s+/g, ' ');
		expect(words).toContain('3 vermietet');
		expect(words).toContain('1 vermietet ab 01.11.2099');
		expect(words).toContain('1 leer');
		expect(words).toContain('1 gesperrt');
	});

	// #1311: eine aufgehobene Wohnung zählt bei den Wohnungen wie in der Liste, aber nicht als leer (Persona Helga 1311 P-1)
	it('zählt eine aufgehobene Wohnung bei den Wohnungen als eigenen Teil, nicht als leer', () => {
		list([building({ apartmentCount: 3, occupiedCount: 1, vacantCount: 1, discontinuedCount: 1 })]);
		const words = byTestId('building-card-b1')!.textContent!.replace(/\s+/g, ' ');
		expect(words).toContain('3 Wohnungen');
		expect(words).toContain('1 leer');
		expect(words).toContain('1 aufgehoben');
	});

	it('plant die Route in Google Maps mit sichtbarer Beschriftung', () => {
		list([building()]);
		const route = byTestId('building-card-b1')!.querySelector<HTMLAnchorElement>(
			'[data-testid="building-route-link"]'
		)!;
		expect(route.textContent!.replace(/\s+/g, ' ')).toContain(
			'Route planen zu Lindenhof (öffnet in neuem Tab)'
		);
		expect(route.getAttribute('target')).toBe('_blank');
		expect(route.getAttribute('rel')).toBe('noopener noreferrer');
		// #1626: a text link, 48 px high: a button's label with the note on the new tab broke in two on the phone
		expect(route.className).toContain('min-h-12');
		expect(route.className).not.toMatch(/border-2|px-6/);
		// icon and one text: label and note flow as one line and break as one text
		expect([...route.children].map((child) => child.tagName.toLowerCase())).toEqual(['svg', 'span']);
		expect(route.lastElementChild!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
			'Route planen zu Lindenhof (öffnet in neuem Tab)'
		);
		expect(route.getAttribute('href')).toBe(
			`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Testweg 1, 8400 Winterthur, Switzerland')}`
		);
	});

	it('sucht nach Name und Ort', () => {
		list([building()]);
		fireEvent(byTestId<HTMLInputElement>('building-search-input')!, 'input', 'Linden');
		const city = byTestId<HTMLInputElement>('building-city-filter')!;
		expect(document.querySelector(`label[for="${city.id}"]`)!.textContent).toContain('Ort');
		fireEvent(city, 'input', 'Winterthur');
		// a GET form to the list (#754): the browser or the router sends what it holds
		const form = city.closest('form')!;
		expect(Object.fromEntries(new FormData(form))).toEqual({ search: 'Linden', city: 'Winterthur' });
	});

	// #682 (Sven): what is typed counts only with «Suchen»; until then there is nothing to reset
	it('bietet das Zurücksetzen erst für eine Suche der Adresse an', () => {
		list([building()]);
		fireEvent(byTestId<HTMLInputElement>('building-search-input')!, 'input', 'Linden');
		expect(document.body.textContent).not.toContain('Filter zurücksetzen');

		url = new URL('http://localhost/buildings?search=Linden');
		list([building()]);
		expect(document.body.textContent).toContain('Filter zurücksetzen');
	});

	it('bietet ohne Gebäude das erste Gebäude an', () => {
		list([]);
		const empty = byTestId('buildings-empty')!;
		expect(empty.textContent).toContain('Noch keine Gebäude');
		expect(empty.querySelector('a')!.getAttribute('href')).toBe('/buildings/new');
	});

	it('meldet eine Suche ohne Treffer und setzt die Filter zurück', () => {
		url = new URL('http://localhost/buildings?search=Gibt%20es%20nicht');
		list([]);
		const empty = byTestId('buildings-empty')!;
		expect(empty.textContent).toContain('Keine Gebäude gefunden');
		expect(empty.querySelector('a')!.getAttribute('href')).toBe('/buildings');
	});

	it('blättert mit der Suche zur nächsten Seite', () => {
		url = new URL('http://localhost/buildings?city=Winterthur');
		list([building()], 25);
		expect(byTestId('pagination-next')!.getAttribute('href')).toBe(
			'/buildings?city=Winterthur&page=2'
		);
	});
});

describe('Gebäudedetail', () => {
	const flat = (id: string, number: string, floor: number, status = 'vacant') => ({
		id,
		buildingId: 'b1',
		number,
		floor,
		area: '70.00',
		rooms: '3.5',
		status
	});
	const detail = (apartments: ReturnType<typeof flat>[], counts = {}, form: unknown = null) =>
		show(BuildingPage, {
			data: {
				building: building({ apartmentCount: apartments.length, ...counts }),
				apartments,
				fuelStocks: [],
				heatingCategories: []
			},
			form
		} as never);

	// #1625: the template of the detail pages
	const columnOf = (element: Element | null) =>
		element!.closest('[data-testid="detail-main"], [data-testid="detail-side"]')?.getAttribute('data-testid');
	it('zeigt die Wohnungen in der breiten Spalte, die Angaben und die Legende in der schmalen', () => {
		detail([flat('a1', '1.01', 1)]);
		expect(columnOf(document.getElementById('apartments-heading'))).toBe('detail-main');
		expect(columnOf(byTestId('fuel-stocks-intro'))).toBe('detail-main');
		expect(columnOf(byTestId('building-address'))).toBe('detail-side');
		expect(columnOf(byTestId('apartment-status-legend'))).toBe('detail-side');
		// the master data first on the phone
		expect(byTestId('detail-side')!.nextElementSibling).toBe(byTestId('detail-main'));
	});

	it('nennt ein Gebäude ohne Tank oder mit stillgelegtem Tank als solches (#72)', () => {
		detail([]);
		expect(byTestId('building-no-tank')).toBeNull();
		detail([], { noTank: true });
		expect(byTestId('building-no-tank')!.textContent!.trim()).toBe('Keiner oder stillgelegt');
	});

	it('nennt Gebäude, Adresse und Baujahr mit dem Weg zurück zur Liste', () => {
		detail([]);
		expect(document.querySelector('h1')!.textContent).toBe('Lindenhof');
		expect(byTestId('breadcrumb-link')!.getAttribute('href')).toBe('/buildings');
		expect(byTestId('building-address')!.textContent).toContain('Testweg 1, 8400 Winterthur');
		expect(byTestId('building-year-built')!.textContent).toBe('1985');
	});

	it('fasst die Belegung so zusammen, dass sie aufgeht', () => {
		detail([flat('a1', '1.01', 1)], {
			apartmentCount: 6,
			occupiedCount: 4,
			reletStarts: ['2099-11-01'],
			vacantCount: 1,
			reservedCount: 0
		});
		expect(text()).toContain('6, davon 4 vermietet, 1 vermietet ab 01.11.2099 und 1 leer');
	});

	// Code-Review 1311-1 C-1, Persona Helga 1311 P-1: die aufgehobene Wohnung zählt mit und steht als eigener Teil
	it('fasst die Belegung mit einer aufgehobenen Wohnung so zusammen, dass sie aufgeht', () => {
		detail([flat('a1', '1.01', 1)], {
			apartmentCount: 3,
			occupiedCount: 1,
			vacantCount: 1,
			reservedCount: 0,
			discontinuedCount: 1
		});
		expect(text()).toContain('3, davon 1 vermietet, 1 leer und 1 aufgehoben');
	});

	it('listet die Wohnungen nach Stockwerk, von unten nach oben', () => {
		detail([
			flat('a3', '10.01', 10, 'occupied'),
			flat('a1', '1.01', 1),
			flat('a0', '0.01', 0),
			flat('a2', '2.01', 2)
		]);
		const floors = [...document.querySelectorAll('[data-testid="apartment-floor"]')].map(
			(heading) => heading.textContent!.trim()
		);
		expect(floors).toEqual(['EG', '1. OG', '2. OG', '10. OG']);
	});

	// #664 (Persona Helga M4, review K-4): the move-out until the Schlussabrechnung exists, in the row's one link
	it('nennt den Auszug bis zur Schlussabrechnung in der Zeile', () => {
		const moveOut = {
			endDate: '2026-06-30',
			tenantName: 'Kevin Fischer',
			period: { start: '2026-01-01', end: '2026-12-31' },
			due: false,
			outside: false
		};
		detail([{ ...flat('a1', '1.01', 1, 'occupied'), moveOut }] as never);
		const row = byTestId('apartment-row-a1')!;
		expect(row.querySelector('[data-testid="apartment-move-out"]')!.textContent!.trim()).toBe(
			'Auszug von Kevin Fischer am 30.06.2026, Schlussabrechnung nach dem 31.12.2026'
		);
		expect(row.querySelectorAll('a')).toHaveLength(1);
	});

	it('macht die ganze Zeile zum Link mit der Wohnung als Linktext', () => {
		detail([flat('a1', '1.01', 1)]);
		const row = byTestId('apartment-row-a1')!;
		const links = row.querySelectorAll('a');
		expect(links).toHaveLength(1);
		expect(links[0].textContent!.trim()).toBe('Wohnung 1.01');
		expect(links[0].getAttribute('href')).toBe('/apartments/a1');
		const words = row.textContent!.replace(/\s+/g, ' ');
		expect(words).toContain('Leer');
		expect(words).toContain('3.5 Zimmer');
		expect(words).toContain('70 m²');
		expect(words).not.toContain('·');
		expect(byTestId('apartment-status-legend')).not.toBeNull();
	});

	it('führt in einem Schritt zu den Rechnungen des Gebäudes (#456)', () => {
		detail([]);
		const invoices = byTestId('building-invoices-button')!;
		expect(invoices.getAttribute('href')).toBe('/invoices?building=b1');
		expect(invoices.textContent!.trim()).toBe('Rechnungen ansehen');
	});

	it('erfasst Wohnungen im Gebäude als nächsten Schritt', () => {
		detail([flat('a1', '1.01', 1)]);
		const add = byTestId('apartment-add-button')!;
		expect(add.getAttribute('href')).toBe('/apartments/new?building=b1');
		expect(add.textContent).toContain('Wohnung erfassen');
	});

	it('bietet ohne Wohnungen die erste Wohnung an', () => {
		detail([]);
		expect(byTestId('apartment-add-button')).toBeNull();
		expect(byTestId('apartment-first-create-button')!.getAttribute('href')).toBe(
			'/apartments/new?building=b1'
		);
	});

	it('nennt vor dem Löschen die Folgen', () => {
		detail([]);
		click('building-delete-button');
		const dialog = document.querySelector('[role=dialog]')!;
		expect(dialog.textContent).toContain('Gebäude löschen?');
		expect(dialog.textContent).toContain('Rechnungen');
		expect(byTestId('building-delete-confirm')!.textContent).toContain('Gebäude löschen');
	});

	it('sagt vor dem Bestätigen, warum ein Gebäude mit Wohnungen nicht gelöscht werden kann', () => {
		detail([flat('a1', '1.01', 1)]);
		click('building-delete-button');
		const dialog = document.querySelector('[role=dialog]')!.textContent;
		expect(dialog).toContain('Das Gebäude enthält noch Wohnungen.');
		expect(dialog).toContain('Löschen Sie zuerst seine Wohnungen.');
		expect(byTestId('building-delete-confirm')).toBeNull();
		expect(byTestId('dialog-cancel')!.textContent!.trim()).toBe('Schliessen');
	});

	// #1258: der Titel sagt die Absage, der Grund steht als Text darunter, nicht noch einmal als Fehlermeldung
	it('sagt die Absage im Titel und zeigt keine Fehlermeldung dazu', () => {
		detail([flat('a1', '1.01', 1)]);
		click('building-delete-button');
		expect(document.querySelector('[role=dialog] h2')!.textContent).toBe(
			'Lindenhof kann nicht gelöscht werden'
		);
		expect(byTestId('form-error')).toBeNull();
	});

	// code review 1258 C-2: ein gescheiterter Aufruf ist keine Absage, er meldet sich wie in jedem Dialog
	it('meldet ein gescheitertes Löschen mit «Das hat nicht geklappt»', () => {
		detail([], {}, { deleteError: 'Gebäude konnte nicht gelöscht werden.' });
		click('building-delete-button');
		expect(byTestId('form-error')!.textContent).toContain('Das hat nicht geklappt');
		expect(byTestId('form-error')!.textContent).toContain('Gebäude konnte nicht gelöscht werden.');
	});
});

describe('Tankbestand', () => {
	const heatingCategories = [
		{ id: 'c1', name: 'Heizung' },
		{ id: 'c3', name: 'Pellets' }
	];
	const detail = (fuelStocks: unknown[] | null, form: unknown = null) =>
		show(BuildingPage, {
			data: { building: building(), apartments: [], fuelStocks, heatingCategories },
			form
		} as never);
	const section = () => byTestId('fuel-stocks')!.textContent!.replace(/\s+/g, ' ');

	// #1098: since #1088 each building has its own Abrechnungsperiode; the help names its last day as the Stichtag
	it.each([
		['calendar', '31.12.', '30.06.', ['2025-01-01', '2025-12-31', '2026-01-01', '2026-12-31']],
		['july-june', '30.06.', '31.12.', ['2025-07-01', '2026-06-30', '2026-07-01', '2027-06-30']],
		[
			'november-october',
			'31.10.',
			'31.12.',
			['2025-11-01', '2026-10-31', '2026-11-01', '2027-10-31']
		]
	])(
		'nennt als Stichtag den letzten Tag der Abrechnungsperiode %s des Gebäudes',
		(accountingPeriod, day, other, [endedStart, endedEnd, nextStart, nextEnd]) => {
			const stockPeriods = {
				ended: { start: endedStart, end: endedEnd },
				next: { start: nextStart, end: nextEnd }
			};
			show(BuildingPage, {
				data: {
					building: building({ accountingPeriod, stockPeriods }),
					apartments: [],
					fuelStocks: [],
					heatingCategories
				},
				form: null
			} as never);

			const help = byTestId('fuel-stocks-intro')!.textContent!;
			expect(help).toContain(`am letzten Tag jeder Abrechnungsperiode`);
			expect(help).toContain(day);
			// #1627: what to enter and when shows; how to calculate stands behind «Mehr dazu», closed at first
			const more = byTestId('fuel-stocks-intro-more') as HTMLDetailsElement;
			expect(more.open).toBe(false);
			expect(byTestId('fuel-stocks-intro-first')!.textContent).toContain(day);
			expect(byTestId('fuel-stocks-intro-first')!.textContent).not.toContain('Den Wert berechnen Sie so');
			expect(more.textContent).toContain('Den Wert berechnen Sie so');
			expect(help).not.toContain(other);
		}
	);

	// #1103: help and field example name the same Stichtag, the end of the last ended period, as the backend names it
	it('nennt in Hilfe und Beispiel denselben Stichtag und die Perioden, die er beendet und beginnt', () => {
		show(BuildingPage, {
			data: {
				building: building({
					accountingPeriod: 'july-june',
					stockPeriods: {
						ended: { start: '2030-07-01', end: '2031-06-30' },
						next: { start: '2031-07-01', end: '2032-06-30' }
					}
				}),
				apartments: [],
				fuelStocks: [],
				heatingCategories
			},
			form: null
		} as never);
		expect(byTestId('fuel-stock-date-input-help')!.textContent).toContain('Beispiel: 30.06.2031');
		expect(byTestId('fuel-stocks-intro')!.textContent).toContain(
			'Der Wert vom 30.06.2031 ist der Endbestand der Abrechnungsperiode 01.07.2030 – 30.06.2031 und der Anfangsbestand der Abrechnungsperiode 01.07.2031 – 30.06.2032.'
		);
	});

	it('listet die Stichtage mit Wert und Kategorie und erklärt, wozu sie dienen und wie man bewertet', () => {
		detail([
			{
				id: 'f1',
				readingDate: '2024-12-31',
				amount: 2650,
				categoryId: 'c1',
				categoryName: 'Heizung'
			}
		]);

		expect(byTestId('fuel-stocks')!.querySelector('h2')!.textContent).toBe('Tankbestand'); // #75
		expect(section()).toContain('den Wert im Tank oder Lager in Franken'); // Pellets und Holz liegen im Lager
		expect(section()).toContain(
			'Nur für Gebäude, die mit Öl, Flüssiggas, Pellets oder Holz heizen.'
		);
		expect(section()).toContain('Anfangsbestand + Einkauf − Endbestand');
		expect(section()).toContain(
			'Menge im Tank oder Lager mal Preis pro Einheit (Liter, kg oder Ster) der letzten Lieferung'
		);
		expect(section()).toContain(
			'Ist mehr im Tank oder Lager als die letzte Lieferung, rechnen Sie den Rest zum Preis der Lieferung davor.'
		);
		expect(section()).toContain(
			'Lesen Sie erst Anfang Januar ab, erfassen Sie den Wert trotzdem per 31.12.'
		);
		expect(byTestId('fuel-stock-f1')!.textContent).toMatch(/31\.12\.2024.*Heizung.*CHF\s2’650\.00/);
		expect(byTestId('fuel-stock-delete-f1')!.getAttribute('aria-label')).toBe(
			'Bestand vom 31.12.2024 löschen'
		);
	});

	it('erfasst einen Stichtag mit Datum, Wert und Kategorie der Heizkosten', () => {
		detail([]);

		// typed as TT.MM.JJJJ, sent as JJJJ-MM-TT
		expect(document.querySelector('input[type="hidden"][name="readingDate"]')).not.toBeNull();
		expect(byTestId<HTMLInputElement>('fuel-stock-amount-input')!.name).toBe('amount');
		const category = byTestId<HTMLSelectElement>('fuel-stock-category-select')!;
		expect(category.name).toBe('categoryId');
		expect([...category.options].map((o) => o.textContent)).toEqual(['Heizung', 'Pellets']);
		expect(category.value).toBe('c1');
		expect(byTestId('fuel-stock-save-button')!.textContent).toContain('Bestand speichern');
	});

	it('zeigt die Fehler beim Erfassen am Feld', () => {
		detail([], { fuelStockErrors: { readingDate: 'Bitte geben Sie den Stichtag ein.' } });

		expect(section()).toContain('Bitte geben Sie den Stichtag ein.');
	});

	it('wählt die Kategorie der bisherigen Stände vor', () => {
		detail([
			{
				id: 'f1',
				readingDate: '2024-12-31',
				amount: 900,
				categoryId: 'c3',
				categoryName: 'Pellets'
			}
		]);

		expect(byTestId<HTMLSelectElement>('fuel-stock-category-select')!.value).toBe('c3');
	});

	// #100 (Fachreview V-4, V-11): sagt auch, was zu tun ist; «Brennstoff» erscheint erst mit den Heizkosten
	it('sagt ohne Kategorie für Brennstoff, wo man eine markiert', () => {
		show(BuildingPage, {
			data: { building: building(), apartments: [], fuelStocks: [], heatingCategories: [] },
			form: null
		} as never);

		expect(section()).toContain(
			'Keine umlagefähige Kategorie ist als Brennstoff markiert. Setzen Sie bei der Kategorie für Ihr Heizmaterial die Häkchen «Heizkosten nach dem Heizprofil verteilen» und «Brennstoff».'
		);
		expect(byTestId('fuel-stock-categories-link')!.getAttribute('href')).toBe('/config/categories');
	});

	it('sagt, wenn die Kategorien nicht geladen werden konnten, statt zu behaupten, es gebe keine', () => {
		show(BuildingPage, {
			data: { building: building(), apartments: [], fuelStocks: [], heatingCategories: null },
			form: null
		} as never);

		expect(section()).toContain(
			'Die Kategorien konnten nicht geladen werden. Laden Sie die Seite neu.'
		);
		expect(section()).not.toContain('Es gibt keine Kategorie');
	});

	it('meldet ein misslungenes Löschen beim Bestand, nicht beim Formular zum Speichern', () => {
		detail(
			[
				{
					id: 'f1',
					readingDate: '2024-12-31',
					amount: 2650,
					categoryId: 'c1',
					categoryName: 'Heizung'
				}
			],
			{
				fuelStockDeleteError: 'Der Bestand konnte nicht gelöscht werden. Laden Sie die Seite neu.'
			}
		);

		expect(byTestId('fuel-stock-delete-error')!.textContent).toContain('Nicht gelöscht');
		expect(byTestId('fuel-stock-error')).toBeNull();
	});

	it('bestätigt das Speichern', () => {
		detail([], { fuelStockSaved: true });

		expect(byTestId('fuel-stock-status')!.textContent).toContain('Bestand gespeichert.');
	});

	it('sagt, wenn die Stichtage nicht geladen werden konnten', () => {
		detail(null);

		expect(section()).toContain(
			'Die Tankbestände konnten nicht geladen werden. Laden Sie die Seite neu.'
		);
	});

	it('löscht einen Stichtag erst nach Bestätigung mit der Folge', () => {
		detail([
			{
				id: 'f1',
				readingDate: '2024-12-31',
				amount: 2650,
				categoryId: 'c1',
				categoryName: 'Heizung'
			}
		]);

		click('fuel-stock-delete-f1');

		const dialog = document.querySelector('[role=dialog]')!;
		expect(dialog.textContent).toContain('Bestand vom 31.12.2024 löschen?');
		expect(dialog.textContent!.replace(/\s+/g, ' ')).toContain(
			'Abrechnungen, die am Tag danach beginnen oder an diesem Tag enden, rechnen dann den Einkauf ab, nicht den Verbrauch. Bestehende Abrechnungen ändern sich nicht: Berechnen Sie danach die Entwürfe beider Perioden mit «Neu berechnen» auf ihrer Seite neu. Versendete Abrechnungen berichtigen Sie mit «Abrechnung berichtigen» auf der Abrechnung.'
		);
		expect(byTestId('fuel-stock-delete-confirm')!.textContent).toContain('Bestand löschen');
	});
});

describe('Gebäude erfassen und bearbeiten', () => {
	const trail = () =>
		[...document.querySelectorAll('[data-testid="breadcrumb-link"]')].map((link) => [
			link.textContent,
			link.getAttribute('href')
		]);

	it('erfasst ein neues Gebäude mit dem Weg zurück zur Liste', () => {
		show(NewBuildingPage, { data: { accountingPeriod: 'calendar' }, form: null } as never);
		expect(document.querySelector('h1')!.textContent).toBe('Neues Gebäude');
		expect(trail()).toEqual([['Gebäude', '/buildings']]);
		expect(byTestId('form-cancel')!.getAttribute('href')).toBe('/buildings');
	});

	it('bearbeitet das Gebäude mit dem Weg zurück zum Gebäude', () => {
		show(EditBuildingPage, { data: { building: building() }, form: null } as never);
		expect(document.querySelector('h1')!.textContent).toBe('Gebäude bearbeiten');
		expect(trail()).toEqual([
			['Gebäude', '/buildings'],
			['Lindenhof', '/buildings/b1']
		]);
		expect(byTestId<HTMLInputElement>('building-name-input')!.value).toBe('Lindenhof');
		expect(byTestId('form-cancel')!.getAttribute('href')).toBe('/buildings/b1');
	});
});
