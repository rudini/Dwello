import { baseLocale, overwriteGetLocale } from '$lib/paraglide/runtime';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readable } from 'svelte/store';
import { flushSync } from 'svelte';

vi.mock('$app/environment', () => ({ browser: true }));
vi.mock('$app/navigation', () => ({
	goto: vi.fn(),
	invalidateAll: vi.fn(),
	afterNavigate: vi.fn()
}));
let url = new URL('http://localhost/invoices?search=Hauswart');
vi.mock('$app/stores', () => ({
	page: { subscribe: (run: (value: unknown) => void) => readable({ url }).subscribe(run) }
}));

import { goto, invalidateAll } from '$app/navigation';
import { get } from 'svelte/store';
import { toasts } from '$lib/stores';
import { m } from '$lib/paraglide/messages';
import { toInvoice } from '$lib/server/invoice';
import InvoicesPage from '../routes/invoices/+page.svelte';
import InvoicePage from '../routes/invoices/[id]/+page.svelte';
import NewInvoicePage from '../routes/invoices/new/+page.svelte';
import EditInvoicePage from '../routes/invoices/[id]/edit/+page.svelte';
import {
	allByTestId,
	byTestId,
	click,
	fakeBff,
	fireEvent,
	settle,
	show,
	submit
} from './helpers/dom';
import validationRefused from '../../tests/contracts/validation-refused.json';
import type { InvoiceWithDetails } from '$lib/types';
import invoiceContract from '../../tests/contracts/invoice.json';
import retention from '../../tests/contracts/invoice-retention.json';
import { invoiceRow } from './helpers/invoice';
import invoiceStatements from '../../tests/contracts/invoice-statements.json';

const buildings = [{ id: 'b1', name: 'Seeblick', address: 'Seeweg 1, 8400 Winterthur' }];
// the fields toCategory fills when the backend has none
const unset = {
	nameFR: '',
	nameIT: '',
	nameEN: '',
	description: '',
	sortOrder: 0,
	isHeatingCost: false,
	isFuel: false
};
const categories = [
	{ ...unset, id: 'c1', name: 'Hauswartung', isAllowedUtilityCost: true },
	{ ...unset, id: 'c2', name: 'Reparaturen', isAllowedUtilityCost: false }
];
const distributionKeys = [
	{ id: 'k1', name: 'Nach Fläche', type: 'predefined', formula: '{area}', usageCount: 0 }
];
const invoice = (overrides = {}) => ({
	id: 'i1',
	buildingId: 'b1',
	buildingName: 'Seeblick',
	buildingAddress: 'Seeweg 1',
	invoiceDate: '2024-03-15',
	billingEntity: 'Hauswart Meier',
	description: 'Hauswartung März',
	amount: 450,
	categoryId: 'c1',
	category: categories[0],
	distributionKeyId: 'k1',
	distributionKey: { id: 'k1', name: 'Nach Fläche' },
	isValidUtilityCost: true,
	invoiceNumber: null,
	servicePeriodStart: null,
	servicePeriodEnd: null,
	manualOverrideReason: null,
	llmConfidence: null,
	categorizationStatus: 'manual' as const,
	beleg: null as InvoiceWithDetails['beleg'],
	createdAt: '2024-03-16T10:00:00Z',
	updatedAt: '2024-03-16T10:00:00Z',
	...overrides
});
const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';
const button = (label: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.includes(label))!;
// #687: «Nicht umlagefähig» is a correct state, shown without the yellow of a warning
const cautionIn = (element: Element) =>
	[element, ...element.querySelectorAll('*')].some((one) =>
		one.getAttribute('class')?.includes('caution')
	);
const badgeOf = (element: Element, label: string) =>
	[...element.querySelectorAll('span')].find((one) => one.textContent?.trim() === label)!;

beforeEach(() => {
	url = new URL('http://localhost/invoices?search=Hauswart');
	vi.mocked(goto).mockClear();
	vi.mocked(invalidateAll).mockClear();
});

describe('Rechnungsliste', () => {
	const list = (invoices: ReturnType<typeof invoice>[], total = invoices.length, page = 1) =>
		show(InvoicesPage, {
			data: {
				invoices,
				total,
				page,
				pageSize: 20,
				buildings,
				categories,
				years: ['2026', '2025', '2024'],
				distributionKeys: [],
				defaultDistributionKeyId: ''
			}
		} as never);

	// #1410 (Entscheid PO): «Behalten» der Rechnungen einer Abrechnungsperiode nach Ablauf der Aufbewahrungsfrist
	describe('Abrechnungsperiode nach Ablauf der Aufbewahrungsfrist', () => {
		const withRetention = (form: object | null = null) =>
			show(InvoicesPage, {
				data: {
					invoices: [],
					total: 0,
					page: 1,
					pageSize: 20,
					buildings,
					categories,
					years: [],
					distributionKeys: [],
					defaultDistributionKeyId: '',
					retention: { ...retention.periods[0], period: '2014' }
				},
				form
			} as never);

		it('sagt, dass die Rechnungen gelöscht werden können, und bietet «Behalten» an', () => {
			withRetention();
			expect(byTestId('invoice-retention-hint')!.textContent).toContain(
				'Rechnungen 2014 von Seeblick können gelöscht werden'
			);
			expect(byTestId('invoice-retention-hint')!.textContent).toContain(
				'Die Aufbewahrungsfrist von 2 Rechnungen dieser Abrechnungsperiode endete am 31.12.2024.'
			);
			const keep = byTestId('invoice-retention-keep')!;
			expect(keep.textContent).toContain('Behalten');
			const form = keep.closest('form')!;
			expect(form.getAttribute('action')).toBe('?/keep');
			expect(Object.fromEntries(new FormData(form))).toEqual({
				buildingId: 'b1',
				periodStart: '2014-01-01'
			});
		});

		// Persona Helga 1410 P-1, Marco P-2, Anna P-3, Sven P-2/P-3: was der Knopf tut, wie bei #459
		it('sagt beim Knopf, was «Behalten» tut', () => {
			withRetention();
			const help = byTestId('invoice-retention-keep-help')!;
			expect(help.textContent).toBe(
				'Mit «Behalten» nennt die Übersicht diese Rechnungen nicht mehr. Dwello löscht nichts; einzelne Rechnungen können Sie weiterhin löschen.'
			);
			expect(byTestId('invoice-retention-keep')!.getAttribute('aria-describedby')).toBe(help.id);
		});

		it('sagt, wenn das Behalten nicht gespeichert wurde', () => {
			withRetention({
				keepError: 'Beim Speichern ist ein Fehler aufgetreten. Versuchen Sie es später erneut.'
			});
			expect(byTestId('invoice-retention-error')!.textContent).toContain(
				'Beim Speichern ist ein Fehler aufgetreten.'
			);
		});
	});

	// the Übersicht's «Rechnungen hochladen» leads here (persona Anna)
	it('öffnet «Rechnungen hochladen» gleich, wenn die Adresse es verlangt', () => {
		url = new URL('http://localhost/invoices?upload');
		list([]);
		expect(byTestId('invoice-upload-building-select')).not.toBeNull();
	});

	// #455 (#268): a click before the page's scripts run opens the dialog through the address, as above
	it('öffnet «Rechnungen hochladen» auch über die Adresse, bevor die Skripte der Seite laufen', () => {
		list([]);
		expect(byTestId('invoice-upload-button')!.getAttribute('href')).toBe('?upload');
		click('invoice-upload-button');
		expect(byTestId('invoice-upload-building-select')).not.toBeNull();
	});

	// After a search the focus moves here, so the number of results is read out
	it('nennt die Treffer in einer Überschrift, die den Fokus nach der Suche nimmt', () => {
		list([invoice()]);
		const results = document.querySelector<HTMLElement>('[data-results]')!;
		expect(results.textContent!.replace(/\s+/g, ' ').trim()).toBe('1 Rechnung');
		expect(results.tabIndex).toBe(-1);
	});

	// #682: as the apartments (#670), over several pages the heading names the invoices shown and the page
	it('nennt über mehreren Seiten oben die gezeigten Rechnungen und die Seite', () => {
		list(
			Array.from({ length: 20 }, (_, i) => invoice({ id: `i${i}` })),
			21
		);
		expect(document.querySelector('[data-results]')!.textContent!.trim()).toBe(
			'Rechnungen 1–20 von 21, Seite 1 von 2'
		);
	});

	it('nennt auf einer Seite mit nur einer Rechnung diese in der Einzahl', () => {
		list([invoice()], 21, 2);
		expect(document.querySelector('[data-results]')!.textContent!.trim()).toBe(
			'Rechnung 21 von 21, Seite 2 von 2'
		);
	});

	it('zeigt Rechnungen mit Kategorie, Betrag und Status', () => {
		list([
			invoice(),
			invoice({
				id: 'i2',
				category: undefined,
				categorizationStatus: 'pending',
				isValidUtilityCost: false
			})
		]);

		expect(byTestId('invoice-row-i1')!.textContent).toContain('Hauswartung');
		expect(byTestId('invoice-row-i1')!.textContent).toContain('Manuell');
		expect(byTestId('invoice-row-i2')!.textContent).toContain('Kategorie fehlt');
		expect(byTestId('invoice-row-i2')!.textContent).toContain('Nicht umlagefähig');
	});

	it('zeigt «Nicht umlagefähig» in der Liste neutral, ohne Warnung (#687)', () => {
		list([invoice({ isValidUtilityCost: false })]);

		expect(cautionIn(badgeOf(byTestId('invoice-row-i1')!, 'Nicht umlagefähig'))).toBe(false);
	});

	it('übernimmt die Suche aus der Adresse und beginnt eine neue Suche auf Seite 1', () => {
		list([invoice()]);
		expect(byTestId<HTMLInputElement>('invoice-search-input')!.value).toBe('Hauswart');

		submit('invoice-search-submit');
		expect(goto).toHaveBeenCalledWith('/invoices?search=Hauswart');
	});

	it('öffnet eine Rechnung über eine ganze Zeile, die den Rechnungssteller nennt', () => {
		list([invoice()]);

		const row = byTestId('invoice-row-i1')!;
		const link = row.querySelector('[data-testid="invoice-view-button"]')!;
		expect(link.getAttribute('href')).toBe('/invoices/i1');
		expect(link.textContent).toContain('Hauswart Meier');
		expect(
			row.querySelector('[data-testid="invoice-edit-button"]')!.getAttribute('aria-label')
		).toContain('Hauswart Meier');
		expect(row.querySelector('[data-testid="invoice-category"]')!.textContent!.trim()).toBe(
			'Hauswartung'
		);
		expect(row.querySelector('[data-testid="invoice-status"]')!.textContent!.trim()).toBe(
			'Manuell'
		);
		expect(row.querySelector('[role="status"], [aria-live]')).toBeNull();
	});

	it('hält „Bearbeiten“ innerhalb der Zeile, statt die Seite zu verbreitern', () => {
		list([invoice()]);
		const row = byTestId('invoice-row-i1')!;
		const action = row.querySelector('[data-testid="invoice-edit-button"]')!.parentElement!;

		expect(row.className).not.toMatch(/col-span|grid-cols/);
		expect(action.className).toMatch(/(^| )@4xl:shrink-0( |$)/);
	});

	it('zählt die Rechnungen in Einzahl und Mehrzahl richtig', () => {
		list([invoice()]);
		expect(text()).toContain('1 Rechnung');
		expect(text()).not.toContain('1 Rechnungen');
	});

	// #682 (Sven): a choice counts only with «Suchen»; until then there is nothing to reset
	it('bietet das Zurücksetzen erst für einen Filter der Adresse an', () => {
		url = new URL('http://localhost/invoices');
		list([invoice()]);
		fireEvent(byTestId<HTMLSelectElement>('invoice-building-filter')!, 'change', 'b1');
		expect(text()).not.toContain('Filter zurücksetzen');

		url = new URL('http://localhost/invoices?building=b1');
		list([invoice()]);
		expect(text()).toContain('Filter zurücksetzen');
	});

	it('filtert nach dem Gebäude aus der Adresse und behält es in der Suche', () => {
		url = new URL('http://localhost/invoices?building=b1');
		list([invoice()]);
		expect(byTestId<HTMLSelectElement>('invoice-building-filter')!.value).toBe('b1');

		submit('invoice-search-submit');
		expect(goto).toHaveBeenCalledWith('/invoices?building=b1');
	});

	it('zeigt die Rechnungen eines Jahres, damit eine Abrechnungsperiode geprüft werden kann', () => {
		url = new URL('http://localhost/invoices?year=2025');
		list([invoice()]);
		const year = byTestId<HTMLSelectElement>('invoice-year-filter')!;
		expect(year.value).toBe('2025');
		expect([...year.options].map((o) => o.text)).toEqual(['Alle Jahre', '2026', '2025', '2024']);

		submit('invoice-search-submit');
		expect(goto).toHaveBeenCalledWith('/invoices?year=2025');
	});

	// #454 (#408 point 1): the list filtered by an Abrechnungsperiode names the filter and the rule
	it('nennt den Filter «Abrechnungsperiode» mit Gebäude und Tagen', () => {
		url = new URL('http://localhost/invoices?building=b1&periodStart=2025-10-01&periodEnd=2025-12-31');
		list([invoice()]);
		expect(byTestId('invoice-period-filter')!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
			'Rechnungen von Seeblick, die in die Abrechnungsperiode 01.10.2025 – 31.12.2025 fallen (nach Leistungszeitraum, sonst Rechnungsdatum)'
		);
	});

	// PO 2026-10-20 (Fachreview 454-1 E-1): also the non-allocable ones, apart
	it('trennt in der Abrechnungsperiode die umlagefähigen von den nicht umlagefähigen Rechnungen', () => {
		url = new URL('http://localhost/invoices?building=b1&periodStart=2025-10-01&periodEnd=2025-12-31');
		list([invoice(), invoice({ id: 'i2', description: 'Dachreparatur', isValidUtilityCost: false })]);
		const group = (testid: string) => byTestId(testid)!.textContent!.replace(/\s+/g, ' ');
		expect(byTestId('invoice-group-allocable')!.querySelector('[data-testid="invoice-group-title"]')!.textContent).toBe(
			'Umlagefähige Kosten'
		);
		expect(group('invoice-group-allocable')).toContain('Hauswartung März');
		expect(group('invoice-group-not-allocable')).toMatch(/^\s*Nicht umlagefähige Kosten.*Dachreparatur/);
		expect(group('invoice-group-allocable')).not.toContain('Dachreparatur');
	});

	// Fachreview 454-1 V-11: a Leistungszeitraum beyond the period counts with its days in it
	it('nennt in der Abrechnungsperiode den Teil einer Rechnung, der in sie fällt', () => {
		url = new URL('http://localhost/invoices?building=b1&periodStart=2025-10-01&periodEnd=2025-12-31');
		list([invoice({ amount: 1200, inPeriodAmount: 413.33 }), invoice({ id: 'i2', description: 'Ganz', inPeriodAmount: 450 })]);
		expect(byTestId('invoice-row-i1')!.querySelector('[data-testid="invoice-in-period"]')!.textContent!.replace(/\s/g, ' ').trim()).toBe(
			'davon CHF 413.33 in der Abrechnungsperiode'
		);
		expect(byTestId('invoice-row-i2')!.querySelector('[data-testid="invoice-in-period"]')).toBeNull();
	});

	// code review 454-1 C-5: only the filter the loader sends
	it('nennt keinen Filter «Abrechnungsperiode» bei einem ungültigen Datum', () => {
		url = new URL('http://localhost/invoices?building=b1&periodStart=2025-13&periodEnd=2025-12-31');
		list([invoice()]);
		expect(byTestId('invoice-period-filter')).toBeNull();
	});

	it('trennt ohne Abrechnungsperiode nicht nach Umlagefähigkeit', () => {
		url = new URL('http://localhost/invoices?building=b1');
		list([invoice(), invoice({ id: 'i2', description: 'Dachreparatur', isValidUtilityCost: false })]);
		expect(byTestId('invoice-group-not-allocable')).toBeNull();
	});

	it('nennt den Filter «Abrechnungsperiode» ohne Gebäude', () => {
		url = new URL('http://localhost/invoices?periodStart=2024-07-01&periodEnd=2025-06-30');
		list([]);
		expect(byTestId('invoice-period-filter')!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
			'Rechnungen, die in die Abrechnungsperiode 01.07.2024 – 30.06.2025 fallen (nach Leistungszeitraum, sonst Rechnungsdatum)'
		);
	});

	it('sagt bei einem Jahr ohne Rechnungen, dass noch keine erfasst sind, statt einen Filterfehler zu vermuten', () => {
		url = new URL('http://localhost/invoices?year=2025');
		list([]);
		expect(text()).toContain('Für 2025 sind noch keine Rechnungen erfasst');
		expect(text()).not.toContain('Versuchen Sie es mit anderen Filtern.');
		expect(byTestId('invoices-empty')!.querySelector('a[href="/invoices/new"]')).not.toBeNull();
	});

	it('öffnet «Rechnungen hochladen» als Dialog auf der Liste', () => {
		list([invoice()]);
		expect(document.querySelector('[role=dialog]')).toBeNull();
		click('invoice-upload-button');
		expect(document.querySelector('[role=dialog]')!.textContent).toContain('Rechnungen hochladen');
	});

	it('meldet eine leere Suche anders als eine leere Liste', () => {
		list([]);
		expect(text()).toContain('Versuchen Sie es mit anderen Filtern.');
	});
});

describe('Rechnungsdetail', () => {
	// #1464 follow-up (PO 22.11.2026): opened from the preview's Kostenabstimmung, the Rechnung leads back to the run
	it('führt aus dem Abrechnungslauf geöffnet über die Brotkrumen zurück zum Abrechnungslauf', () => {
		const returnTo = '/statements/generate?schritt=3&from=invoice';
		show(InvoicePage, { data: { invoice: invoice(), returnTo } });

		expect(allByTestId('breadcrumb-link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
			['Abrechnungen erstellen', returnTo]
		]);
	});

	// code review 1464-back-1 C-1: editing it keeps the way back to the run
	it('gibt aus dem Abrechnungslauf geöffnet den Weg zurück auch dem Bearbeiten mit', () => {
		const returnTo = '/statements/generate?schritt=3&from=invoice';
		show(InvoicePage, { data: { invoice: invoice(), returnTo } });

		expect(byTestId('invoice-edit-button')!.getAttribute('href')).toBe(
			`/invoices/${invoice().id}/edit?returnTo=${encodeURIComponent(returnTo)}`
		);
	});

	// #1625: the template of the detail pages; the content carries the master data of a Rechnung, so it comes first
	it('zeigt die Angaben in der breiten Spalte zuerst, Beleg und Löschen in der schmalen', () => {
		show(InvoicePage, { data: { invoice: invoice(), returnTo: null } });
		const main = byTestId('detail-main')!;
		const side = byTestId('detail-side')!;

		expect(main.contains(byTestId('invoice-amount'))).toBe(true);
		expect(side.contains(byTestId('invoice-delete-button'))).toBe(true);
		expect(main.nextElementSibling).toBe(side);
	});

	it('führt sonst über die Brotkrumen zur Rechnungsliste', () => {
		show(InvoicePage, { data: { invoice: invoice(), returnTo: null } });

		expect(allByTestId('breadcrumb-link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
			['Rechnungen', '/invoices']
		]);
	});

	it('zeigt die Einschätzung der KI und eine manuelle Korrektur', () => {
		show(InvoicePage, {
			data: {
				invoice: invoice({
					categorizationStatus: 'auto-categorized',
					llmConfidence: 0.86,
					manualOverrideReason: 'Vertrag geprüft'
				})
			}
		});

		expect(text()).toContain('Automatisch kategorisiert');
		expect(text()).toContain('86 %');
		expect(text()).toContain('Vertrag geprüft');
	});

	// Auch eine Rechnung, die der Liegenschaftsverwalter selbst ausgeschlossen hat: der Hinweis nennt nicht das Gesetz als
	// Grund, und nur die Gebäudeversicherung, nicht Versicherungen allgemein (#185, Fachreview H-11)
	// Das Beispiel heisst wie die vordefinierte Kategorie (Code-Review K-2)
	// Titel nach der Folge statt nach dem Gesetz (Fachreview H-23), fr-Zitierweise (Code-Review M-7)
	// OR ausgeschrieben: die Rechnung zeigt den Hinweis allein (#292, Fachreview V-10); ohne Umbruch im Verweis (#1028)
	it.each([
		['fr', 'assurance du bâtiment, impôt foncier', 'Pas dans le décompte des charges', '(art.\u00a0256,\u00a0al.\u00a01, 256b et 257a du Code des obligations,\u00a0CO)'],
		['it', 'assicurazione dell’immobile, imposta immobiliare', 'Esclusa dal conteggio spese accessorie', '(art.\u00a0256\u00a0cpv.\u00a01, 256b e 257a del Codice delle obbligazioni,\u00a0CO)'],
		['en', 'building insurance, property tax', 'Not in the utility cost statement', '(Art.\u00a0256\u00a0para.\u00a01, 256b and 257a Code of Obligations,\u00a0CO)']
	] as const)('nennt auf %s die Gebäudeversicherung mit dem Namen ihrer Kategorie', (locale, example, title, citation) => {
		overwriteGetLocale(() => locale);
		try {
			show(InvoicePage, { data: { invoice: invoice({ isValidUtilityCost: false }) } });

			const note = byTestId('invoice-legal-note')!.textContent;
			expect(note).toContain(example);
			expect(note).toContain(title);
			expect(note).toContain(citation);
		} finally {
			overwriteGetLocale(() => baseLocale);
		}
	});

	it('erklärt, dass eine nicht umlagefähige Rechnung nicht abgerechnet wird', () => {
		show(InvoicePage, { data: { invoice: invoice({ isValidUtilityCost: false }) } });

		// Der Titel nennt die Folge, nicht das Gesetz als Grund (Fachreview H-23)
		expect(byTestId('invoice-legal-note')!.textContent).toContain('Nicht in der Nebenkostenabrechnung');
		expect(byTestId('invoice-legal-note')!.textContent).not.toContain('Schweizer Mietrecht');
		expect(byTestId('invoice-legal-note')!.textContent).toContain(
			'Diese Rechnung fliesst nicht in die Nebenkostenabrechnung ein. Typische nicht umlagefähige Kosten: Reparaturen, Gebäudeversicherung, Liegenschaftssteuer, Hypothekarzinsen (Art.\u00a0256\u00a0Absatz\u00a01, 256b und 257a Obligationenrecht,\u00a0OR).'
		);
	});

	it('zeigt «Nicht umlagefähig» im Detail neutral, ohne Warnung (#687)', () => {
		show(InvoicePage, { data: { invoice: invoice({ isValidUtilityCost: false }) } });

		expect(cautionIn(badgeOf(byTestId('invoice-utility-cost')!, 'Nicht umlagefähig'))).toBe(false);
	});

	it('zeigt den Hinweis «Nicht in der Nebenkostenabrechnung» neutral, ohne Warnung (#687)', () => {
		show(InvoicePage, { data: { invoice: invoice({ isValidUtilityCost: false }) } });

		expect(cautionIn(byTestId('invoice-legal-note')!)).toBe(false);
	});

	// Der Grund der eigenen Kategorie statt der allgemeinen Liste, nicht als Warnung (#292, Entscheid #221 B)
	describe('Grund der vordefinierten Kategorie', () => {
		const repairs = {
			...invoiceContract,
			isValidUtilityCost: false,
			category: { ...invoiceContract.category, name: 'Repairs', nameDE: 'Reparaturen', isAllowedUtilityCost: false }
		};
		const reason = () => byTestId('category-reason')?.textContent?.trim();

		it('nennt bei einer umlagefähigen Rechnung den Grund ihrer Kategorie', () => {
			show(InvoicePage, { data: { invoice: toInvoice(invoiceRow(invoiceContract)) } });

			expect(reason()).toBe(m.categories_reason_caretaker());
		});

		it('nennt bei einer nicht umlagefähigen Rechnung den Grund statt der Warnung', () => {
			show(InvoicePage, { data: { invoice: toInvoice(invoiceRow(repairs)) } });

			expect(reason()).toBe(m.categories_reason_repairs());
			expect(byTestId('invoice-legal-note')).toBeNull();
		});

		// «Keiner – … pro Wohnung verteilt» neben «also nicht umlagefähig» widerspräche dem Grund (Personas Helga P-1, Weber P-5)
		it('sagt bei einer nicht umlagefähigen Rechnung ohne Verteilschlüssel nicht, wie sie verteilt würde', () => {
			show(InvoicePage, {
				data: {
					invoice: toInvoice(
						invoiceRow({ ...repairs, distributionKey: null, distributionKeyId: null })
					)
				}
			});

			expect(text()).not.toContain(m.invoices_no_key());
			expect(text()).not.toContain(m.glossary_key_term());
		});

		it('nennt keinen Grund, wenn der Liegenschaftsverwalter die Rechnung ausgeschlossen hat', () => {
			show(InvoicePage, {
				data: { invoice: toInvoice(invoiceRow({ ...invoiceContract, isValidUtilityCost: false })) }
			});

			expect(reason()).toBeUndefined();
			expect(byTestId('invoice-legal-note')!.textContent).toContain(m.invoices_legal_text());
		});

		it('nennt keinen Grund, wenn die vordefinierte Kategorie umgestellt ist', () => {
			const changed = { ...repairs, isValidUtilityCost: true };
			show(InvoicePage, {
				data: {
					invoice: toInvoice(
						invoiceRow({
							...changed,
							category: { ...changed.category, isAllowedUtilityCost: true }
						})
					)
				}
			});

			expect(reason()).toBeUndefined();
		});
	});

	it('zeigt den Leistungszeitraum, der statt des Rechnungsdatums die Periode bestimmt', () => {
		show(InvoicePage, {
			data: {
				invoice: invoice({ servicePeriodStart: '2024-10-01', servicePeriodEnd: '2024-12-31' })
			}
		});

		expect(text()).toContain('Leistungszeitraum 01.10.2024 – 31.12.2024');
		expect(text()).not.toContain('Bestimmt, in welche Abrechnungsperiode');
	});

	// #1469 (PO 23.11.2026, Fachreview 1469-1 V-3, V-4): in der Kategorie des Tanks im Gebäude sagt die Rechnung, ob sie
	// als Lieferung in den Tank zählt; eine nicht umlagefähige zählt in keiner Abrechnung und sagt nichts
	describe('Lieferung in den Tank', () => {
		const delivery =
			'Zählt als Lieferung in den Tank. Gilt die Rechnung für eine längere Zeit, zum Beispiel für eine Tankrevision, tragen Sie diese Zeit als Leistungszeitraum ein.';
		const notDelivery = 'Zählt mit den Tagen ihres Leistungszeitraums, nicht als Lieferung in den Tank.';
		const hint = () => byTestId('invoice-tank-hint')?.textContent?.trim();
		const shown = (overrides: object, tank: string | undefined = 'c1') => {
			show(InvoicePage, { data: { invoice: invoice(overrides), tank } });
			return hint();
		};

		it.each([
			['ohne Leistungszeitraum', {}, delivery],
			['mit eintägigem Leistungszeitraum', { servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' }, delivery],
			['mit Leistungszeitraum über mehrere Tage', { servicePeriodStart: '2018-02-09', servicePeriodEnd: '2028-02-09' }, notDelivery]
		])('sagt in der Kategorie des Tanks bei einer Rechnung %s, wie sie zählt', (_, overrides, expected) => {
			expect(shown(overrides)).toBe(expected);
		});

		// Fachreview 1469-3 V-9: a delivery counts over the whole period, not only its days in it
		it('sagt bei einer Lieferung mit eintägigem Leistungszeitraum nicht, dass nur die Tage in der Periode zählen', () => {
			shown({ servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' });
			expect(text()).toContain('Leistungszeitraum 10.03.2025 – 10.03.2025');
			expect(text()).not.toContain('Nur die Tage in der Abrechnungsperiode zählen.');
		});

		// an invoice whose category is a fuel, or with false one that is none
		const fuelInvoice = (values: object, isFuel = true) => invoice({ ...values, category: { ...categories[0], isFuel } });

		// #1478 (Code-Review 1478-1 C-1): a one-day invoice of another fuel category beside the tank is a delivery too
		it('sagt bei einer eintägigen Rechnung einer anderen Brennstoff-Kategorie nicht, dass nur die Tage in der Periode zählen', () => {
			show(InvoicePage, { data: { invoice: fuelInvoice({ servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' }), tank: 'c2' } });
			expect(text()).toContain('Leistungszeitraum 10.03.2025 – 10.03.2025');
			expect(text()).not.toContain('Nur die Tage in der Abrechnungsperiode zählen.');
		});

		// Fachreview 1478-2 V-10 (persona Marco P-1): it says how it counts instead
		it('sagt bei einer eintägigen Rechnung einer anderen Brennstoff-Kategorie, dass sie als Lieferung von Heizmaterial zählt', () => {
			show(InvoicePage, { data: { invoice: fuelInvoice({ servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' }), tank: 'c2' } });
			expect(byTestId('invoice-fuel-hint')?.textContent?.trim()).toBe(
				'Zählt als Lieferung von Heizmaterial, nicht in den Tank: Sie gilt für die ganze Abrechnungsperiode ihres Liefertags. Für diese Kategorie gibt es keinen Tankbestand; abgerechnet wird der Einkauf. Gilt die Rechnung für eine längere Zeit, zum Beispiel für die Reinigung des Ofens, tragen Sie diese Zeit als Leistungszeitraum ein.'
			);
		});

		// #1480 (Fachreview 1480-1 V-2, Code-Review 1480-1 C-1): without a tank's category (no reading at all, #1474, or a
		// building recorded without a tank) a one-day invoice of a fuel category is a delivery too and says so
		it.each([
			['de', 'Zählt als Lieferung von Heizmaterial, ganz in der Abrechnungsperiode ihres Liefertags. Das Gebäude hat keinen Tank, oder für sein Heizmaterial ist kein Tankbestand erfasst; abgerechnet wird deshalb der Einkauf. Gilt die Rechnung für eine längere Zeit, zum Beispiel für die Reinigung des Ofens, tragen Sie diese Zeit als Leistungszeitraum ein.'],
			['fr', 'Compte comme livraison de combustible, entièrement dans la période de décompte de son jour de livraison. L’immeuble n’a pas de citerne, ou aucun stock de combustible n’est saisi pour lui ; ce sont donc les achats qui sont décomptés. Si la facture porte sur une période plus longue, par exemple pour le nettoyage du poêle, saisissez cette période comme période de prestation.'],
			['it', 'Conta come fornitura di combustibile, interamente nel periodo di conteggio del suo giorno di fornitura. L’immobile non ha un serbatoio, oppure per il suo combustibile non è registrata alcuna scorta; si conteggiano quindi gli acquisti. Se la fattura vale per un periodo più lungo, per esempio per la pulizia della stufa, inserisca questo periodo come periodo di prestazione.'],
			['en', 'Counts as a delivery of fuel, wholly in the billing period of its delivery day. The building has no tank, or no fuel stock is recorded for it; the purchase is therefore billed. If the invoice covers a longer time, for example cleaning the stove, enter that time as the service period.']
		] as const)('sagt auf %s bei einer eintägigen Brennstoff-Rechnung ohne Tankbestand, dass sie als Lieferung zählt', (locale, hint) => {
			overwriteGetLocale(() => locale);
			try {
				show(InvoicePage, { data: { invoice: fuelInvoice({ servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' }) } });
				expect(byTestId('invoice-fuel-hint')?.textContent?.trim()).toBe(hint);
			} finally {
				overwriteGetLocale(() => baseLocale);
			}
		});

		it('sagt bei einer eintägigen Brennstoff-Rechnung ohne Tankbestand nicht, dass nur die Tage in der Periode zählen', () => {
			show(InvoicePage, { data: { invoice: fuelInvoice({ servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' }) } });
			expect(text()).toContain('Leistungszeitraum 10.03.2025 – 10.03.2025');
			expect(text()).not.toContain('Nur die Tage in der Abrechnungsperiode zählen.');
		});

		// Code-Review 1478-feature-1 C-1: the tank's own category is a fuel too, its delivery goes into the tank
		it('sagt bei einer eintägigen Lieferung in den Tank nichts zur Lieferung von Heizmaterial', () => {
			show(InvoicePage, { data: { invoice: fuelInvoice({ servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' }), tank: 'c1' } });
			expect(byTestId('invoice-tank-hint')).not.toBeNull();
			expect(byTestId('invoice-fuel-hint')).toBeNull();
		});

		// Code-Review 1478-2 C-4: a non-allocable invoice counts in no statement, as in the tank's category
		it('sagt bei einer nicht umlagefähigen eintägigen Rechnung einer anderen Brennstoff-Kategorie, dass nur die Tage zählen', () => {
			const values = { servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10', isValidUtilityCost: false };
			show(InvoicePage, { data: { invoice: fuelInvoice(values), tank: 'c2' } });
			expect(text()).toContain('Nur die Tage in der Abrechnungsperiode zählen.');
		});

		it('sagt bei einer eintägigen Rechnung einer anderen Kategorie, die kein Brennstoff ist, dass nur die Tage zählen', () => {
			show(InvoicePage, { data: { invoice: fuelInvoice({ servicePeriodStart: '2025-03-10', servicePeriodEnd: '2025-03-10' }, false), tank: 'c2' } });
			expect(text()).toContain('Nur die Tage in der Abrechnungsperiode zählen.');
		});

		it('sagt in einer anderen Kategorie als der des Tanks nichts zur Lieferung', () => {
			expect(shown({}, 'c2')).toBeUndefined();
		});

		it('sagt bei einer nicht umlagefähigen Rechnung in der Kategorie des Tanks nichts zur Lieferung', () => {
			expect(shown({ isValidUtilityCost: false })).toBeUndefined();
		});
	});

	// Nachzügler oder danach geändert: die Abrechnungen der Periode rechnen sie nicht so ab, wie sie jetzt ist (#96)
	// #378, Personas Anna und Marco: die Warnung führt zu den Abrechnungen, die zu berichtigen sind
	it('verlinkt die Abrechnungen des Gebäudes in der Periode, die diese Rechnung vermissen', () => {
		show(InvoicePage, {
			data: { invoice: invoice(), missedIn: [{ start: '2024-01-01', end: '2024-12-31' }] }
		});

		const link = byTestId('invoice-missed-warning')!.querySelector('a')!;
		expect(link.textContent).toBe('Abrechnungen von Seeblick ansehen');
		expect(link.getAttribute('href')).toBe('/statements?building=b1&periodStart=2024-01-01&periodEnd=2024-12-31');
		// several periods give links of the same name: each is described by its period's sentence (C-8)
		expect(document.getElementById(link.getAttribute('aria-describedby')!)!.textContent).toContain(
			'Abrechnungsperiode 01.01.2024 – 31.12.2024'
		);
	});

	it('weist darauf hin, wenn Abrechnungen der Periode diese Rechnung nicht oder mit einem früheren Stand abrechnen', () => {
		show(InvoicePage, {
			data: { invoice: invoice(), missedIn: [{ start: '2024-01-01', end: '2024-12-31' }] }
		});

		const warning = byTestId('invoice-missed-warning')!;
		const hint = warning.textContent!.replace(/\s+/g, ' ');
		expect(hint).toContain('Abrechnungen nicht aktuell');
		expect(hint).toContain(
			'Für die Abrechnungsperiode 01.01.2024 – 31.12.2024 gibt es schon Abrechnungen ohne diese Rechnung oder mit einem früheren Stand davon.'
		);
		expect(hint).toContain(
			'Berechnen Sie die Entwürfe dieser Periode mit «Neu berechnen» auf ihrer Seite neu, dann rechnen sie die Rechnung so ab, wie sie jetzt ist.'
		);
		expect(hint).toContain(
			'Versendete Abrechnungen berichtigen Sie mit «Abrechnung berichtigen» auf der Abrechnung. Die berichtigte Abrechnung rechnet an, was schon bezahlt ist. Forderungen aus der Nebenkostenabrechnung verjähren in der Regel nach fünf Jahren (Art. 128 Ziff. 1 OR); ab wann die Frist läuft, ist nicht einheitlich geklärt. Lassen Sie sich im Zweifel beraten.'
		);
	});

	// Der Mieter kann Einsicht in die Belege einer versendeten Abrechnung verlangen
	it('warnt vor dem Löschen einer schon abgerechneten Rechnung', () => {
		show(InvoicePage, {
			data: { invoice: invoice(), billedIn: [{ start: '2024-01-01', end: '2024-12-31' }] }
		});

		click('invoice-delete-button');

		const dialog = document.querySelector('[role=dialog]')!.textContent!.replace(/\s+/g, ' ');
		expect(dialog).toContain('Abrechnungsperiode 01.01.2024 – 31.12.2024');
		expect(dialog).toContain(
			'Löschen Sie nur falsch erfasste Rechnungen oder Akontorechnungen, an deren Stelle eine Schlussrechnung tritt. Ersetzt eine Schlussrechnung diese Akontorechnung, erfassen Sie zuerst die Schlussrechnung. Die Entwürfe enthalten diese Rechnung weiter: Berechnen Sie danach die Entwürfe mit «Neu berechnen» auf ihrer Seite neu. Versendete oder bezahlte Abrechnungen berichtigen Sie mit «Abrechnung berichtigen» auf der Abrechnung; die berichtigte Abrechnung rechnet an, was schon bezahlt ist. Bewahren Sie die Originalrechnung auf: Der Mieter kann Einsicht verlangen.'
		);
	});

	// #245 (Dr. Weber P-5 of #233): also the delete confirmation names the statements and their state
	it('nennt beim Löschen einer abgerechneten Rechnung die Abrechnungen mit Nummer und Status', () => {
		show(InvoicePage, {
			data: {
				invoice: invoice(),
				billedIn: [{ start: '2024-01-01', end: '2024-12-31' }],
				statements: [{ id: 's1', statementNumber: 'NK-2024-0001', status: 'sent' }]
			}
		} as never);
		click('invoice-delete-button');
		expect(document.querySelector('[role=dialog]')!.textContent).toContain('NK-2024-0001, Versendet');
	});

	it('löscht die Rechnung nach Bestätigung und kehrt zur Liste zurück', async () => {
		const calls = fakeBff(() => [204]);
		show(InvoicePage, { data: { invoice: invoice() } });

		click('invoice-delete-button');
		click('invoice-delete-confirm');
		await settle();

		expect(calls).toEqual([{ method: 'DELETE', path: '/invoices/i1', body: undefined }]);
		expect(goto).toHaveBeenCalledWith('/invoices');
		expect(get(toasts).at(-1)!.message).toBe('Rechnung von Hauswart Meier gelöscht');
	});

	it('meldet ein misslungenes Löschen auf Deutsch, auch wenn der Server Englisch antwortet', async () => {
		fakeBff(() => [404, { error: 'Invoice not found' }]);
		show(InvoicePage, { data: { invoice: invoice() } });

		click('invoice-delete-button');
		click('invoice-delete-confirm');
		await settle();

		expect(text()).toContain('Die Rechnung konnte nicht gelöscht werden.');
		expect(text()).not.toContain('Invoice not found');
	});

	it('meldet eine nicht lesbare Serverantwort auf Deutsch', async () => {
		globalThis.fetch = vi.fn(async () => new Response('<html>Bad Gateway</html>', { status: 502 }));
		show(InvoicePage, { data: { invoice: invoice() } });

		click(button('Neu kategorisieren'));
		await settle();

		expect(byTestId('invoice-recategorize-error')!.textContent).toContain(
			'Ein unerwarteter Fehler ist aufgetreten. Versuchen Sie es erneut.'
		);
	});

	// #127: a refusal without a code the UI knows showed the server's own (English) text
	it('meldet ein misslungenes Neu-Kategorisieren ohne Code in Worten der Oberfläche', async () => {
		fakeBff(() => [500, { error: 'Failed to recategorize invoice' }]);
		show(InvoicePage, { data: { invoice: invoice() } });

		click(button('Neu kategorisieren'));
		await settle();

		expect(byTestId('invoice-recategorize-error')!.textContent).toContain(
			'Ein unerwarteter Fehler ist aufgetreten. Versuchen Sie es erneut.'
		);
		expect(text()).not.toContain('Failed to recategorize invoice');
	});

	it('erklärt eine Rechnung ohne Verteilschlüssel, statt einen Fehler anzudeuten', () => {
		show(InvoicePage, { data: { invoice: invoice({ distributionKey: undefined }) } });

		// Fachreview 452-2 V-24: named as statement and PDF name it
		expect(text()).toContain('Keiner – die Kosten werden gleichmässig pro Wohnung verteilt, wie «Pro Einheit»');
		expect(text()).not.toContain('Nicht zugewiesen');
	});

	it('meldet einen Fehler beim Neu-Kategorisieren', async () => {
		fakeBff(() => [503, { error: { code: 'LLM', message: 'KI nicht erreichbar' } }]);
		show(InvoicePage, {
			data: {
				invoice: invoice({
					category: undefined,
					distributionKey: undefined,
					categorizationStatus: 'pending'
				})
			}
		});

		click(button('Neu kategorisieren'));
		await settle();

		expect(text()).toContain('Kategorisierung fehlgeschlagen');
		expect(text()).toContain('Nicht kategorisiert');
		expect(invalidateAll).not.toHaveBeenCalled();
	});

	// The KI runs while saving: an invoice without category is not waiting for anything
	it('sagt bei einer Rechnung ohne Kategorie nicht, dass noch etwas läuft', () => {
		show(InvoicePage, {
			data: { invoice: invoice({ category: undefined, categorizationStatus: 'pending' }) }
		});

		expect(text()).toContain('Nicht kategorisiert – bitte Kategorie wählen');
		expect(text()).not.toMatch(/ausstehend/i);
	});

	it('nennt den Grund, wenn die KI nicht kategorisieren konnte', async () => {
		fakeBff(() => [503, { error: 'KI unavailable', code: 'KI_UNAVAILABLE', params: {} }]);
		show(InvoicePage, { data: { invoice: invoice() } });

		click(button('Neu kategorisieren'));
		await settle();

		expect(byTestId('invoice-recategorize-error')!.textContent).toContain(
			'Die KI ist nicht erreichbar oder hat keine passende Kategorie geliefert.'
		);
	});

	it('zeigt beim Neu-Kategorisieren, dass die KI arbeitet, und den Fehler gleich beim Knopf', async () => {
		fakeBff(() => [503, { error: 'Die KI ist nicht erreichbar.' }]);
		show(InvoicePage, { data: { invoice: invoice() } });

		click(button('Neu kategorisieren'));
		const busyButton = byTestId('invoice-recategorize-button')!;
		expect(busyButton.textContent).toContain('Wird kategorisiert …');
		expect(busyButton.getAttribute('aria-busy')).toBe('true');
		await settle();

		const message = byTestId('invoice-recategorize-error')!.closest(
			'[role="alert"]'
		) as HTMLElement;
		const recategorizeButton = byTestId('invoice-recategorize-button')!;
		expect(message.closest('section')).toBe(recategorizeButton.closest('section'));
		expect(
			recategorizeButton.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		// focus moves to the message, which also brings it into view on a phone
		expect(document.activeElement).toBe(message);
	});

	it('zeigt den gespeicherten Grund, warum die Kategorie der KI überschrieben wurde', () => {
		show(InvoicePage, {
			data: { invoice: invoice({ manualOverrideReason: 'Reparatur, keine Wartung' }) }
		});

		expect(byTestId('invoice-override-reason')!.textContent).toContain('Reparatur, keine Wartung');
	});

	it('lädt die Rechnung nach dem Neu-Kategorisieren neu', async () => {
		fakeBff(() => [200, { category: categories[0] }]);
		show(InvoicePage, { data: { invoice: invoice() } });

		click(button('Neu kategorisieren'));
		await settle();

		expect(invalidateAll).toHaveBeenCalled();
	});
});

describe('Rechnung erfassen', () => {
	const data = (llmAvailable: boolean, opened = {}) => ({
		buildings,
		categories,
		distributionKeys,
		llmAvailable,
		defaultDistributionKeyId: 'k1',
		buildingId: '',
		returnTo: null,
		...opened
	});
	const fill = () => {
		fireEvent(byTestId<HTMLSelectElement>('invoice-building-select')!, 'change', 'b1');
		fireEvent(
			byTestId<HTMLInputElement>('invoice-billing-entity-input')!,
			'input',
			'Hauswart Meier'
		);
		fireEvent(
			byTestId<HTMLInputElement>('invoice-description-input')!,
			'input',
			'Hauswartung März'
		);
		fireEvent(byTestId<HTMLInputElement>('invoice-amount-input')!, 'input', '450');
	};

	it('verlangt Gebäude, Rechnungssteller, Beschreibung und Betrag', () => {
		const calls = fakeBff();
		show(NewInvoicePage, { data: data(false) } as never);

		submit('submit-button');

		expect(text()).toContain('Bitte wählen Sie ein Gebäude.');
		expect(text()).toContain('Bitte geben Sie einen Rechnungssteller ein.');
		expect(text()).toContain('Bitte geben Sie einen gültigen Betrag ein.');
		expect(calls).toEqual([]);
	});

	// Eine Rechnung für das 4. Quartal kommt im Januar: der Leistungszeitraum ordnet sie dem alten Jahr zu
	it('speichert den Leistungszeitraum der Rechnung', async () => {
		const calls = fakeBff(() => [201, { id: 'i9' }]);
		show(NewInvoicePage, { data: data(false) } as never);
		fill();
		expect(text()).toContain('Leistungszeitraum');
		fireEvent(byTestId<HTMLInputElement>('invoice-service-start-input')!, 'input', '01.10.2024');
		fireEvent(byTestId<HTMLInputElement>('invoice-service-end-input')!, 'input', '31.12.2024');

		submit('submit-button');
		await settle();

		expect(calls.at(-2)).toMatchObject({
			method: 'POST',
			path: '/invoices',
			body: { servicePeriodStart: '2024-10-01', servicePeriodEnd: '2024-12-31' }
		});
	});

	// Hilfe und Feldbeispiele nennen dasselbe Jahr, auch im nächsten Jahr (#250, Persona Dr. Weber)
	it('nennt im Leistungszeitraum dasselbe Jahr wie die Beispiele der Datumsfelder', () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2027-03-01T10:00:00Z'));
		try {
			show(NewInvoicePage, { data: data(false) } as never);
			const end = byTestId<HTMLInputElement>('invoice-service-end-input')!;
			fireEvent(end, 'input', 'Ende März');
			end.dispatchEvent(new Event('blur'));
			flushSync();

			expect(text()).toContain('zum Beispiel 31.12.2027.');
			const help = byTestId('invoice-service-period-help')!.textContent!;
			expect(help).toContain('Für das 4. Quartal also 01.10.2027 bis 31.12.2027');
			// welcher Boiler gemeint ist und wann der Zeitraum endet (Personas Dr. Weber P-2, Helga P-5)
			expect(help).toContain(
				'endet am Tag, bevor die Arbeit das nächste Mal gemacht wird. Ein Beispiel: Der Boiler der zentralen Warmwasseranlage wird am 01.04.2027 entkalkt'
			);
			expect(help).toContain('Geben Sie dann 01.04.2027 bis 31.03.2032 ein.');
			expect(help.match(/\d{4}/g)).toEqual(['2027', '2027', '2027', '2027', '2032']);
		} finally {
			vi.useRealTimers();
		}
	});

	// #751 (persona Helga P-2 on #451): four paragraphs took about 650 px at 200 % zoom before «Beginn»
	it('zeigt beim Leistungszeitraum den ersten Absatz und die übrigen zugeklappt hinter «Mehr dazu»', () => {
		show(NewInvoicePage, { data: data(false) } as never);
		const more = byTestId<HTMLDetailsElement>('invoice-service-period-more')!;

		expect(byTestId('invoice-service-period-first')!.textContent).toContain('Für welche Zeit gilt die Rechnung?');
		expect(more.open).toBe(false);
		expect(more.querySelector('summary')!.textContent!.trim()).toBe(
			'Mehr dazu: Zeiträume, Kosten über mehrere Jahre, Entkalken'
		);
		expect(more.textContent).toContain('Kosten, die nur alle paar Jahre anfallen');
		expect(more.textContent).toContain('Das Entkalken der zentralen Warmwasseranlage ist umlagefähig');
		expect(more.textContent).not.toContain('Für welche Zeit gilt die Rechnung?');
	});

	// Kosten über mehrere Jahre: das Entkalken eines Boilers in der Wohnung nur, wenn der Mietvertrag es nennt (#254)
	it('erklärt beim Leistungszeitraum Kosten über mehrere Jahre und den Boiler in der Wohnung', () => {
		show(NewInvoicePage, { data: data(false) } as never);
		const help = byTestId('invoice-service-period-help')!.textContent!;

		expect(help).toContain(
			'Kosten, die nur alle paar Jahre anfallen, verteilen Sie mit dem Leistungszeitraum über diese Jahre.'
		);
		// #455 (#276): the Leistungszeitraum of the last invoice stays when the work comes earlier or later
		expect(help).toContain(
			'Kommt die Arbeit früher wieder, ändern Sie den Leistungszeitraum der letzten Rechnung nicht: Sonst ändern sich die Teile, die schon abgerechnet sind. Bis zu seinem Ende zählen dann beide Rechnungen. Kommt sie später, zählt in den Monaten dazwischen keine.'
		);
		expect(help).toContain(
			'Bei einem Boiler in der Wohnung ist das umstritten: Verrechnen Sie es nur, wenn der Mietvertrag das Entkalken des Boilers ausdrücklich als Nebenkosten nennt. Im Zweifel ist es nicht umlagefähig.'
		);
	});

	it('verlangt zum Beginn des Leistungszeitraums auch das Ende', () => {
		const calls = fakeBff();
		show(NewInvoicePage, { data: data(false) } as never);
		fill();
		fireEvent(byTestId<HTMLInputElement>('invoice-service-start-input')!, 'input', '01.10.2024');

		submit('submit-button');

		expect(text()).toContain('Bitte geben Sie auch das Ende des Leistungszeitraums ein.');
		expect(calls).toEqual([]);
	});

	it('übernimmt einen sicheren KI-Vorschlag und speichert ihn mit der Rechnung', async () => {
		const calls = fakeBff(({ path }) =>
			path === '/invoices/categorize'
				? [
						200,
						{
							category: categories[0],
							confidence: 0.9,
							isAllowedUtilityCost: true,
							reasoning: 'Hauswart',
							source: 'llm'
						}
					]
				: [201, { id: 'i9' }]
		);
		show(NewInvoicePage, { data: data(true) } as never);
		expect(text()).toContain('KI-Kategorisierung ist aktiv');

		fill();
		byTestId('invoice-description-input')!.dispatchEvent(new Event('blur'));
		await settle();
		expect(byTestId<HTMLSelectElement>('invoice-category-select')!.value).toBe('c1');

		submit('submit-button');
		await settle();

		expect(calls.at(-2)).toMatchObject({
			method: 'POST',
			path: '/invoices',
			body: {
				buildingId: 'b1',
				amount: '450',
				categoryId: 'c1',
				distributionKeyId: 'k1',
				llmCategoryId: 'c1',
				llmConfidence: '0.9'
			}
		});
		expect(goto).toHaveBeenCalledWith('/invoices');
	});

	it('lässt einen unsicheren KI-Vorschlag übernehmen', async () => {
		fakeBff(() => [
			200,
			{ category: categories[1], confidence: 0.4, isAllowedUtilityCost: false, source: 'llm' }
		]);
		show(NewInvoicePage, { data: data(true) } as never);

		fill();
		byTestId('invoice-billing-entity-input')!.dispatchEvent(new Event('blur'));
		await settle();
		expect(byTestId<HTMLSelectElement>('invoice-category-select')!.value).toBe('');

		click(button('Übernehmen'));
		expect(byTestId<HTMLSelectElement>('invoice-category-select')!.value).toBe('c2');
		expect(byTestId<HTMLInputElement>('invoice-utility-cost-checkbox')!.checked).toBe(false);
	});

	// Kosten einer nicht umlagefähigen Kategorie bleiben bei den Eigentümern (OR 257a)
	it('sperrt „Umlagefähig“ für eine nicht umlagefähige Kategorie', async () => {
		show(NewInvoicePage, { data: data(false) } as never);
		const category = byTestId<HTMLSelectElement>('invoice-category-select')!;

		category.value = 'c2';
		category.dispatchEvent(new Event('change'));
		await settle();

		expect(byTestId<HTMLInputElement>('invoice-utility-cost-checkbox')!.disabled).toBe(true);
		// eine eigene Kategorie hat keine Begründung: der allgemeine Satz nennt keine Beispiele (#1195, Fachreview V-1)
		expect(byTestId('invoice-category-warning')!.textContent).toContain(
			'Diese Kategorie ist als nicht umlagefähig festgelegt. Ihre Kosten tragen Sie als Vermieter.'
		);
	});

	it('zeigt den Hinweis zur nicht umlagefähigen Kategorie neutral, ohne Warnung (#687)', async () => {
		show(NewInvoicePage, { data: data(false) } as never);
		const category = byTestId<HTMLSelectElement>('invoice-category-select')!;

		category.value = 'c2';
		category.dispatchEvent(new Event('change'));
		await settle();

		const note = byTestId('invoice-category-warning')!;
		expect(note.textContent).toContain('Nicht umlagefähige Kategorie');
		expect(note.querySelector('#invoice-category-warning-text')!.textContent).toBe(
			'Diese Kategorie ist als nicht umlagefähig festgelegt. Ihre Kosten tragen Sie als Vermieter.'
		);
		expect(cautionIn(note)).toBe(false);
	});

	it('nennt im Hinweis die Begründung einer vordefinierten Kategorie statt des allgemeinen Satzes (#1195)', async () => {
		const repairs = { ...categories[1], id: 'c3', key: 'Repairs', predefined: true };
		show(NewInvoicePage, { data: { ...data(false), categories: [...categories, repairs] } } as never);

		fireEvent(byTestId<HTMLSelectElement>('invoice-category-select')!, 'change', 'c3');
		await settle();

		expect(byTestId('invoice-category-warning-text')!.textContent!.trim()).toBe(m.categories_reason_repairs());
	});

	it('sagt bei „Umlagefähig“, was das Kästchen gerade bewirkt (Persona Marco)', async () => {
		show(NewInvoicePage, { data: data(false) } as never);
		const help = () => byTestId('invoice-utility-cost-checkbox-help')!.textContent;
		expect(help()).toBe('Die Rechnung fliesst in die Nebenkostenabrechnung ein.');
		fireEvent(byTestId<HTMLSelectElement>('invoice-category-select')!, 'change', 'c2');
		await settle();
		expect(help()).toBe('Die Rechnung fliesst nicht in die Nebenkostenabrechnung ein.');
	});

	it('sagt, dass ohne Leistungszeitraum das Rechnungsdatum die Abrechnungsperiode bestimmt', () => {
		show(NewInvoicePage, { data: data(false) } as never);
		expect(document.querySelector('#invoiceDate-help')!.textContent).toContain(
			'Ohne Leistungszeitraum bestimmt es, in welche Abrechnungsperiode die Rechnung fällt'
		);
	});

	// Der Assistent erstellt die Abrechnungen gerade: er bleibt der Weg, auch wenn Abrechnungen die Rechnung nicht enthalten
	it('wählt das Gebäude vor und kehrt nach dem Speichern zum Assistenten zurück', async () => {
		fakeBff((call) =>
			call.path === '/invoices/i9/statements'
				? [200, { ...invoiceStatements, missedIn: invoiceStatements.billedIn }]
				: [201, { ...invoiceContract, id: 'i9' }]
		);
		show(NewInvoicePage, {
			data: data(false, { buildingId: 'b1', returnTo: '/statements/generate' })
		} as never);

		expect(byTestId<HTMLSelectElement>('invoice-building-select')!.value).toBe('b1');
		expect(byTestId('form-cancel')!.getAttribute('href')).toBe('/statements/generate');
		fill();
		submit('submit-button');
		await settle();

		expect(goto).toHaveBeenCalledWith('/statements/generate');
	});

	// #378: auf der Rechnungsliste stünde nur «gespeichert»; die Seite der Rechnung warnt vor den Abrechnungen ohne sie
	it('öffnet nach dem Speichern die Rechnung, wenn Abrechnungen ihrer Periode sie nicht enthalten', async () => {
		const calls = fakeBff((call) =>
			call.path === '/invoices/i9/statements'
				? [200, { ...invoiceStatements, missedIn: invoiceStatements.billedIn }]
				: [201, { ...invoiceContract, id: 'i9' }]
		);
		show(NewInvoicePage, { data: data(false) } as never);
		fill();
		submit('submit-button');
		await settle();

		expect(calls.at(-1)).toMatchObject({ method: 'GET', path: '/invoices/i9/statements' });
		expect(goto).toHaveBeenCalledWith('/invoices/i9');
	});

	// Ohne Antwort weiss Dwello nicht, ob Abrechnungen die Rechnung vermissen: die Seite der Rechnung prüft es selbst
	it('öffnet nach dem Speichern die Rechnung, wenn sich ihre Abrechnungen nicht prüfen lassen', async () => {
		fakeBff((call) => (call.method === 'GET' ? [500] : [201, { ...invoiceContract, id: 'i9' }]));
		show(NewInvoicePage, { data: data(false) } as never);
		fill();
		submit('submit-button');
		await settle();

		expect(goto).toHaveBeenCalledWith('/invoices/i9');
	});

	it('lässt die Rechnung nicht zweimal speichern, während Dwello ihre Abrechnungen prüft', async () => {
		globalThis.fetch = (async (_url: string, init?: RequestInit) =>
			init?.method === 'POST'
				? Response.json({ ...invoiceContract, id: 'i9' }, { status: 201 })
				: new Promise(() => {})) as typeof fetch;
		show(NewInvoicePage, { data: data(false) } as never);
		fill();
		submit('submit-button');
		await settle();

		expect(byTestId<HTMLButtonElement>('submit-button')!.getAttribute('aria-disabled')).toBe('true');
	});

	it('sagt, wie eine Rechnung ohne Verteilschlüssel verteilt wird', () => {
		show(NewInvoicePage, { data: data(false) } as never);
		expect(document.querySelector('#distributionKey-help')!.textContent).toContain(
			'Dwello schlägt den Verteilschlüssel vor, den die letzte Rechnung dieser Kategorie im Gebäude hat, sonst den aus den Einstellungen.'
		);
	});

	it('warnt, wenn das Rechnungsdatum nicht in der Abrechnungsperiode des Assistenten liegt', () => {
		show(NewInvoicePage, {
			data: data(false, {
				returnTo: '/statements/generate',
				period: { start: '2025-01-01', end: '2025-12-31' }
			})
		} as never);
		const date = byTestId<HTMLInputElement>('invoice-date-input')!;
		// no "today" from the wizard: an invoice for an earlier period gets its date chosen on purpose
		expect(date.value).toBe('');
		expect(byTestId('invoice-period-warning')).toBeNull();

		fireEvent(date, 'input', '10.10.2026');
		expect(byTestId('invoice-period-warning')!.textContent!.replace(/\s+/g, ' ')).toContain(
			'Das Rechnungsdatum liegt nicht in der Abrechnungsperiode 01.01.2025 – 31.12.2025'
		);

		fireEvent(date, 'input', '15.11.2025');
		expect(byTestId('invoice-period-warning')).toBeNull();
	});

	it('nennt den Leistungszeitraum als Grund, wenn er ausserhalb der Abrechnungsperiode liegt', () => {
		show(NewInvoicePage, {
			data: data(false, {
				returnTo: '/statements/generate',
				period: { start: '2025-01-01', end: '2025-12-31' }
			})
		} as never);
		fireEvent(byTestId<HTMLInputElement>('invoice-date-input')!, 'input', '15.01.2025');
		fireEvent(byTestId<HTMLInputElement>('invoice-service-start-input')!, 'input', '01.10.2024');
		fireEvent(byTestId<HTMLInputElement>('invoice-service-end-input')!, 'input', '31.12.2024');

		expect(byTestId('invoice-period-warning')!.textContent).toContain(
			'Der Leistungszeitraum liegt nicht in der Abrechnungsperiode'
		);
	});

	// Eine Öllieferung ist Vorrat: ihr Verbrauch zählt über den Tankbestand, die Lieferung ganz in der Periode ihres
	// Liefertags, des Endes ihres Leistungszeitraums (#451, Fachreview M-1, V-14)
	// the sentence on deliveries only in the category of the building's tank, and first (Code-Review C-2, Fachreview
	// V-20, V-29; Helga P-1, P-2, P-4 of #451: district heating in a «Heizung» category has no tank)
	it('erklärt, wann ein Leistungszeitraum hingehört, auch bei einer Lieferung in den Tank', () => {
		const fuel = { id: 'c3', name: 'Heizöl', isAllowedUtilityCost: true, isFuel: true };
		show(NewInvoicePage, { data: data(false, { categories: [...categories, fuel], tanks: { b1: 'c3' } }) } as never);
		const delivery =
			'Bei einer Lieferung von Heizöl, Flüssiggas, Pellets oder Holz zählt der Verbrauch über den Tankbestand des Gebäudes. Tragen Sie als Beginn und als Ende den Tag der Lieferung ein.';
		const periods = 'Geben Sie den Leistungszeitraum bei Rechnungen für einen Zeitraum an, zum Beispiel ein Quartal oder ein Jahr.';

		expect(text()).toContain(periods);
		expect(text()).not.toContain('Nicht für Lieferungen von Heizöl');
		fireEvent(byTestId<HTMLSelectElement>('invoice-category-select')!, 'change', 'c3');
		expect(text()).not.toContain(delivery); // no building with this tank chosen yet
		fireEvent(byTestId<HTMLSelectElement>('invoice-building-select')!, 'change', 'b1');
		expect(text()).toContain(delivery);
		expect(text().indexOf(delivery)).toBeLessThan(text().indexOf(periods));
		// #1469 (Fachreview 1469-1 V-2): a Leistungszeitraum over several days makes no delivery
		expect(text()).toContain(
			'Eine Rechnung mit einem Leistungszeitraum über mehrere Tage, zum Beispiel für die Tankrevision, ist keine Lieferung: Sie zählt mit den Tagen ihres Leistungszeitraums in jeder Abrechnungsperiode.'
		);
		expect(text()).not.toContain('dessen letzter Tag');
	});

	it('warnt ohne Abrechnungsperiode nicht', () => {
		show(NewInvoicePage, { data: data(false, { period: null }) } as never);
		expect(byTestId('invoice-period-warning')).toBeNull();
	});

	it('bietet die Kategorien nach Umlagefähigkeit gruppiert an', () => {
		show(NewInvoicePage, { data: data(false) } as never);
		const groups = [...byTestId('invoice-category-select')!.querySelectorAll('optgroup')];
		expect(groups.map((group) => [group.label, group.textContent])).toEqual([
			['Umlagefähige Kosten', 'Hauswartung'],
			['Nicht umlagefähige Kosten', 'Reparaturen']
		]);
	});

	it('bleibt bei einem Fehler des Backends auf der Seite', async () => {
		fakeBff(() => [400, { error: { code: 'VALIDATION', message: 'Ungültiger Betrag' } }]);
		show(NewInvoicePage, { data: data(false) } as never);

		fill();
		submit('submit-button');
		await settle();

		expect(goto).not.toHaveBeenCalled();
	});
});

describe('Rechnung bearbeiten', () => {
	const edit = (overrides = {}) =>
		show(EditInvoicePage, {
			data: { invoice: invoice(overrides), buildings, categories, distributionKeys }
		} as never);

	// #451, M-1 (Code-Review C-11): in der Kategorie des Tanks im Gebäude erklärt das Formular, welcher Tag eine Lieferung
	// zählt
	it('erklärt bei einer Lieferung von Heizmaterial den Tag der Lieferung', () => {
		const fuel = { id: 'c3', name: 'Heizöl', isAllowedUtilityCost: true, isFuel: true };
		show(EditInvoicePage, {
			data: { invoice: invoice({ categoryId: 'c3' }), buildings, categories: [...categories, fuel], distributionKeys, tanks: { b1: 'c3' } }
		} as never);

		expect(text()).toContain('Tragen Sie als Beginn und als Ende den Tag der Lieferung ein.');
		fireEvent(byTestId<HTMLSelectElement>('invoice-category-select')!, 'change', 'c1');
		expect(text()).not.toContain('Tag der Lieferung');
	});

	// #455 (#268): wer den Betrag ändert, sieht dort, dass Akontorechnungen abgezogen sind
	it('zeigt beim Betrag den Hinweis auf abgezogene Akontorechnungen', () => {
		edit({ beleg: { fileName: 'werke.pdf', mimeType: 'application/pdf', deductedAmount: '1000.00', nonAllocableItems: false } });
		expect(byTestId('invoice-deducted-hint')!.textContent).toContain('Auf dem Beleg sind Akontorechnungen von CHF\u00a01’000.00 abgezogen. Der Betrag ist das Total vor dem Abzug.');
		expect(byTestId('invoice-deducted-rule')!.textContent).toBe(
			'Prüfen Sie, dass die Akontorechnungen nicht zusätzlich erfasst sind. Ist eine noch erfasst, löschen Sie sie auf ihrer Seite mit «Rechnung löschen», auch wenn sie schon abgerechnet ist, und führen Sie danach die Abrechnungen mit ihr nach: Entwürfe mit «Neu berechnen», versendete oder bezahlte mit «Abrechnung berichtigen». Der Leistungszeitraum ist der auf dem Beleg.'
		);
	});

	// #245 (product owner): the Kategorie is required here as on upload
	it('verlangt die Kategorie, wie beim Hochladen', () => {
		const calls = fakeBff();
		edit({ categoryId: undefined, category: undefined });
		expect(document.querySelector('label[for="category"]')!.textContent).not.toContain('optional');
		submit('submit-button');
		expect(text()).toContain('Wählen Sie eine Kategorie.');
		expect(calls).toEqual([]);
	});

	// #245 (Dr. Weber P-5 of #233): the warning says in which statements, and in what state, the invoice is
	it('nennt in der Warnung die Abrechnungen mit Nummer und Status', () => {
		show(EditInvoicePage, {
			data: {
				invoice: invoice(),
				buildings,
				categories,
				distributionKeys,
				billedIn: [{ start: '2024-01-01', end: '2024-12-31' }],
				statements: [{ id: 's1', statementNumber: 'NK-2024-0001', status: 'draft' }]
			}
		} as never);
		expect(byTestId('invoice-billed-warning')!.textContent).toContain('NK-2024-0001, Entwurf');
	});

	// #245 (Helga P-6 of #233): a checkbox that cannot be ticked looks so
	it('zeigt «Umlagefähig» bei einer nicht umlagefähigen Kategorie gesperrt', () => {
		edit({ categoryId: 'c2', category: categories[1], isValidUtilityCost: false });
		const box = byTestId<HTMLInputElement>('invoice-utility-cost-checkbox')!;
		expect(box.disabled).toBe(true);
		expect(box.closest('label')!.className).toContain('opacity-60');
	});

	it('warnt, wenn die Rechnung schon in Abrechnungen steckt, und nennt die Folge', () => {
		show(EditInvoicePage, {
			data: {
				invoice: invoice(),
				buildings,
				categories,
				distributionKeys,
				// same start, different end: both listed
				billedIn: [
					{ start: '2024-01-01', end: '2024-12-31' },
					{ start: '2024-01-01', end: '2024-06-30' }
				]
			}
		} as never);

		const warning = byTestId('invoice-billed-warning')!.textContent!.replace(/\s+/g, ' ');
		expect(warning).toContain('Abrechnungsperiode 01.01.2024 – 31.12.2024');
		expect(warning).toContain('Abrechnungsperiode 01.01.2024 – 30.06.2024');
		expect(warning).toContain(
			'Ändern Sie diese Rechnung, stimmen diese Abrechnungen nicht mehr. Berechnen Sie danach die Entwürfe mit «Neu berechnen» auf ihrer Seite neu. Versendete oder bezahlte Abrechnungen berichtigen Sie mit «Abrechnung berichtigen» auf der Abrechnung; die berichtigte Abrechnung rechnet an, was schon bezahlt ist.'
		);
	});

	it('weist beim Bearbeiten auf Abrechnungen ohne diese Rechnung hin', () => {
		show(EditInvoicePage, {
			data: {
				invoice: invoice(),
				buildings,
				categories,
				distributionKeys,
				missedIn: [{ start: '2024-01-01', end: '2024-12-31' }]
			}
		} as never);

		expect(byTestId('invoice-missed-warning')).not.toBeNull();
	});

	it('zeigt den Betrag mit zwei Nachkommastellen', () => {
		edit({ amount: 480 });
		expect(byTestId<HTMLInputElement>('invoice-amount-input')!.value).toBe('480.00');
	});

	it('speichert den Rechnungssteller ohne Leerzeichen am Rand und bestätigt das Speichern', async () => {
		toasts.set([]);
		const calls = fakeBff(() => [200, {}]);
		edit();

		fireEvent(
			byTestId<HTMLInputElement>('invoice-billing-entity-input')!,
			'input',
			'  Hauswart Huber  '
		);
		submit('submit-button');
		await settle();

		expect(calls[0].body).toMatchObject({ billingEntityName: 'Hauswart Huber' });
		expect(get(toasts).map((toast) => toast.message)).toContain(
			'Rechnung von Hauswart Huber gespeichert'
		);
	});

	it('lässt die Rechnungsnummer korrigieren (Persona Helga)', async () => {
		const calls = fakeBff(() => [200, {}]);
		edit({ invoiceNumber: 'R-1001' });
		expect(byTestId<HTMLInputElement>('invoice-number-input')!.value).toBe('R-1001');
		fireEvent(byTestId<HTMLInputElement>('invoice-number-input')!, 'input', ' R-1002 ');
		submit('submit-button');
		await settle();
		expect(calls[0].body).toMatchObject({ invoiceNumber: 'R-1002' });
	});

	it('speichert erst nach einer Änderung', async () => {
		const calls = fakeBff(() => [200, {}]);
		edit();
		expect(byTestId<HTMLButtonElement>('submit-button')!.disabled).toBe(true);

		fireEvent(byTestId<HTMLInputElement>('invoice-amount-input')!, 'input', '480');
		expect(text()).toContain('Ungespeicherte Änderungen');
		submit('submit-button');
		await settle();

		expect(calls).toEqual([
			expect.objectContaining({
				method: 'PUT',
				path: '/invoices/i1',
				body: expect.objectContaining({ amount: '480' })
			})
		]);
		expect(goto).toHaveBeenCalledWith('/invoices/i1');
	});

	// Persona Dr. Weber P-2 (#452): aus der Vorschau geöffnet, führt Speichern und Abbrechen zurück
	it('kehrt nach dem Speichern und beim Abbrechen zum Assistenten zurück', async () => {
		fakeBff(() => [200, {}]);
		const returnTo = '/statements/generate?schritt=3';
		show(EditInvoicePage, {
			data: { invoice: invoice(), buildings, categories, distributionKeys, returnTo }
		} as never);

		expect(byTestId('form-cancel')!.getAttribute('href')).toBe(returnTo);
		fireEvent(byTestId<HTMLInputElement>('invoice-amount-input')!, 'input', '480');
		submit('submit-button');
		await settle();
		expect(goto).toHaveBeenCalledWith(returnTo);
	});

	it('verlangt einen Grund, wenn die Kategorie der KI geändert wird', async () => {
		const calls = fakeBff(() => [200, {}]);
		edit({
			llmConfidence: 0.9,
			llmCategory: categories[0],
			categorizationStatus: 'auto-categorized'
		});

		fireEvent(byTestId<HTMLSelectElement>('invoice-category-select')!, 'change', 'c2');
		submit('submit-button');
		expect(text()).toContain('Bitte geben Sie einen Grund für die Änderung an.');
		expect(calls).toEqual([]);

		fireEvent(
			document.querySelector<HTMLTextAreaElement>('#overrideReason')!,
			'input',
			'Reparatur, keine Wartung'
		);
		submit('submit-button');
		await settle();
		expect(calls[0].body).toMatchObject({
			categoryId: 'c2',
			manualOverrideReason: 'Reparatur, keine Wartung'
		});
	});

	// #127: a refusal without a code the UI knows showed the server's own text
	it('zeigt einen Fehler beim Speichern in Worten der Oberfläche, nicht den Text des Servers', async () => {
		fakeBff(() => [400, { error: 'Failed to update invoice' }]); // errorBody of a refusal without code
		edit();

		fireEvent(byTestId<HTMLInputElement>('invoice-amount-input')!, 'input', '480');
		submit('submit-button');
		await settle();

		expect(text()).toContain('Die Rechnung konnte nicht gespeichert werden. Versuchen Sie es erneut.');
		expect(text()).not.toContain('Failed to update invoice');
		expect(allByTestId('submit-button')).toHaveLength(1);
	});

	it('nennt beim Speichern den Grund, den das Backend mit Code angibt', async () => {
		fakeBff(() => [422, validationRefused]);
		edit();

		fireEvent(byTestId<HTMLInputElement>('invoice-amount-input')!, 'input', '480');
		submit('submit-button');
		await settle();

		expect(text()).toContain(
			'Fehler beim Speichern: Die Anfrage war ungültig. Laden Sie die Seite neu und versuchen Sie es erneut.'
		);
	});
});

describe('Beleg einer Rechnung', () => {
	const detail = (overrides = {}, billedIn: { start: string; end: string }[] = []) =>
		show(InvoicePage, { data: { invoice: invoice(overrides), billedIn } } as never);

	it('zeigt den gespeicherten Beleg in einem neuen Tab und bietet an, ihn zu ersetzen', () => {
		detail({ beleg: { fileName: 'huber-q1.pdf', mimeType: 'application/pdf' } });
		expect(byTestId('invoice-document-link')!.getAttribute('href')).toBe('/invoices/i1/document');
		expect(byTestId('invoice-document-link')!.getAttribute('target')).toBe('_blank');
		expect(byTestId('invoice-document-upload-button')!.textContent).toContain('Beleg ersetzen');
		expect(byTestId('invoice-keep-original')!.textContent).toContain('Bewahren Sie die Originalrechnung auf');
	});

	// #455 (#268): the browser's own file button speaks the browser's language, not the interface's
	it('bietet die Datei des Belegs mit einem eigenen Knopf an und nennt die gewählte Datei', () => {
		detail();
		const input = byTestId<HTMLInputElement>('invoice-document-file-input')!;
		const choose = byTestId('invoice-document-file-choose')!;
		expect(choose.textContent!.trim()).toBe('Datei auswählen');
		expect(choose.closest('label')!.htmlFor).toBe(input.id);
		expect(input.classList).toContain('sr-only');
		expect(byTestId('invoice-document-file-chosen')!.textContent!.trim()).toBe('Keine Datei ausgewählt');
		Object.defineProperty(input, 'files', { value: [new File(['%PDF-'], 'huber-q2.pdf')], configurable: true });
		input.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(byTestId('invoice-document-file-chosen')!.textContent!.trim()).toBe('huber-q2.pdf');
	});

	it('sagt, dass kein Beleg gespeichert ist, und bietet an, einen hinzuzufügen', () => {
		detail();
		expect(byTestId('invoice-document-link')).toBeNull();
		expect(text()).toContain('Zu dieser Rechnung ist kein Beleg gespeichert.');
		expect(byTestId('invoice-document-upload-button')!.textContent).toContain('Beleg hinzufügen');
	});

	it('warnt bei einer abgerechneten Rechnung, dass Mieter den Beleg verlangen können', () => {
		detail({ beleg: { fileName: 'huber-q1.pdf', mimeType: 'application/pdf' } }, [{ start: '2024-01-01', end: '2024-12-31' }]);
		expect(byTestId('invoice-document-billed')!.textContent).toContain(
			'Die Rechnung ist abgerechnet; Mieter können den Beleg verlangen.'
		);
	});

	it('sagt beim Löschen, dass der Beleg mitgelöscht wird', () => {
		detail({ beleg: { fileName: 'huber-q1.pdf', mimeType: 'application/pdf' } });
		click('invoice-delete-button');
		expect(byTestId('invoice-delete-document-note')!.textContent).toBe('Der Beleg wird ebenfalls gelöscht.');
	});

	// #1410 (Fachreview 1410-1 M-1): bis wann die Rechnung aufzubewahren ist und warum; ohne Frist kein Hinweis
	it('nennt beim Löschen das Ende der Aufbewahrungsfrist und die Rechtsgrundlage', () => {
		show(InvoicePage, { data: { invoice: toInvoice(invoiceRow(invoiceContract)) } } as never);
		click('invoice-delete-button');
		expect(byTestId('invoice-delete-retention-note')!.textContent).toBe(
			'Bewahren Sie die Originalrechnung bis zum 31.12.2036 auf, auf Papier oder als Datei. Wer zur Buchführung verpflichtet ist, muss Buchungsbelege 10 Jahre ab Ende des Geschäftsjahres aufbewahren (Art.\u00a0958f\u00a0OR). Auch als Privatperson brauchen Sie die Rechnung bis dann: Die Steuerbehörde kann bis 10 Jahre nach Ende der Steuerperiode ein Nachsteuerverfahren einleiten (Art.\u00a0152\u00a0DBG).'
		);
	});

	// Persona Sven 1410 P-1 (Entscheid PO in #1410): die Beschreibung der Bestätigung ist ihr erster Absatz und die Frist
	it('beschreibt die Bestätigung zum Löschen mit ihrem ersten Absatz und der Aufbewahrungsfrist', () => {
		show(InvoicePage, { data: { invoice: toInvoice(invoiceRow(invoiceContract)) } } as never);
		click('invoice-delete-button');
		const ids = document.querySelector('[role="dialog"]')!.getAttribute('aria-describedby')!.split(' ');
		const said = (id: string) => document.getElementById(id)!.textContent!.replace(/\s+/g, ' ').trim();
		expect(ids.map(said)).toEqual([
			'Die Rechnung von Hauswart Huber über CHF 450.00 wird gelöscht. Sie fliesst dann in keine neue Nebenkostenabrechnung mehr ein. Das lässt sich nicht rückgängig machen.',
			said('invoice-delete-retention-note')
		]);
	});

	it('nennt beim Löschen nach Ablauf der Aufbewahrungsfrist keine Frist', () => {
		show(InvoicePage, {
			data: { invoice: toInvoice(invoiceRow({ ...invoiceContract, keepUntil: null })) }
		} as never);
		click('invoice-delete-button');
		expect(byTestId('invoice-delete-confirm')).not.toBeNull();
		expect(byTestId('invoice-delete-retention-note')).toBeNull();
	});

	// Fachreview 1410-1 V-2 (Entscheid PO): bis zum Verkauf des Gebäudes, statt eines Datums
	it('nennt beim Löschen einer wertvermehrenden Investition den Verkauf des Gebäudes', () => {
		show(InvoicePage, {
			data: { invoice: toInvoice(invoiceRow({ ...invoiceContract, keepUntil: 'sale' })) }
		} as never);
		click('invoice-delete-button');
		expect(byTestId('invoice-delete-retention-note')!.textContent).toBe(
			'Rechnungen für wertvermehrende Investitionen bewahren Sie auf, bis Sie das Gebäude verkaufen: Sie belegen die Anlagekosten bei der Grundstückgewinnsteuer.'
		);
	});

	// Fachreview 1410-1 V-3 (Entscheid PO): nach der Aufbewahrungsfrist wird keine Abrechnung nicht aktuell
	it('verlangt beim Löschen nach Ablauf der Aufbewahrungsfrist keine Berichtigung der Abrechnungen', () => {
		detail({ keepUntil: null }, [{ start: '2014-01-01', end: '2014-12-31' }]);
		click('invoice-delete-button');
		expect(byTestId('invoice-delete-confirm')).not.toBeNull();
		expect(byTestId('invoice-delete-billed-text')).toBeNull();
	});

	it('verlangt beim Löschen innerhalb der Aufbewahrungsfrist die Berichtigung der Abrechnungen', () => {
		detail({ keepUntil: '2034-12-31' }, [{ start: '2024-01-01', end: '2024-12-31' }]);
		click('invoice-delete-button');
		expect(byTestId('invoice-delete-billed-text')).not.toBeNull();
	});

	it('zeigt, was die KI beim Hochladen auf dem Beleg gesehen hat (Persona Anna; Fachreview V-3, V-4)', () => {
		const beleg = { fileName: 'werke.pdf', mimeType: 'application/pdf', deductedAmount: '1000.00', nonAllocableItems: true };
		detail({ beleg });
		// the Akonto hint sits at the Betrag (#455)
		expect(byTestId('invoice-document-hints')!.textContent).not.toContain('Akontorechnungen');
		expect(byTestId('invoice-document-hints')!.textContent).toContain(
			'Der Beleg enthält auch Kosten, die nicht umlagefähig sind (z. B. Reparaturen). Prüfen Sie, dass der Betrag nur den umlagefähigen Teil enthält und der Rest als eigene Rechnung in einer nicht umlagefähigen Kategorie erfasst ist.'
		);
		// an invoice that is not allocable keeps all its costs out already
		document.body.innerHTML = '';
		detail({ beleg: { ...beleg, deductedAmount: null }, isValidUtilityCost: false });
		expect(byTestId('invoice-document-hints')).toBeNull();
	});

	// #455 (#268): eine kurze Zeile beim Betrag, die Regel als Hilfetext darunter
	it('zeigt abgezogene Akontorechnungen beim Betrag, mit der Regel darunter', () => {
		detail({ beleg: { fileName: 'werke.pdf', mimeType: 'application/pdf', deductedAmount: '1000.00', nonAllocableItems: false } });
		const hint = byTestId('invoice-deducted-hint')!;
		expect(hint.textContent).toContain('Auf dem Beleg sind Akontorechnungen von CHF\u00a01’000.00 abgezogen. Der Betrag ist das Total vor dem Abzug.');
		expect(byTestId('invoice-deducted-rule')!.textContent).toBe(
			'Prüfen Sie, dass die Akontorechnungen nicht zusätzlich erfasst sind. Ist eine noch erfasst, löschen Sie sie auf ihrer Seite mit «Rechnung löschen», auch wenn sie schon abgerechnet ist, und führen Sie danach die Abrechnungen mit ihr nach: Entwürfe mit «Neu berechnen», versendete oder bezahlte mit «Abrechnung berichtigen». Der Leistungszeitraum ist der auf dem Beleg.'
		);
		// next to the Betrag, in the facts of the invoice
		expect(byTestId('invoice-amount')!.closest('div')!.contains(hint)).toBe(true);
	});

	// #455 (#263): immer, mit Nummer und Status jeder Abrechnung, verlinkt
	it('nennt die Abrechnungen, in denen die Rechnung enthalten ist, mit Nummer und Status', () => {
		show(InvoicePage, {
			data: {
				invoice: invoice(),
				billedIn: [{ start: '2024-01-01', end: '2024-12-31' }],
				statements: [
					{ id: 's1', statementNumber: 'NK-2024-0001', status: 'draft' },
					{ id: 's2', statementNumber: 'NK-2024-0002', status: 'replaced' }
				]
			}
		} as never);
		const links = allByTestId('invoice-billed-in-link');
		expect(links.map((link) => link.textContent!.trim())).toEqual(['NK-2024-0001, Entwurf', 'NK-2024-0002, Ersetzt']);
		expect(links.map((link) => link.getAttribute('href'))).toEqual(['/statements/s1', '/statements/s2']);
		expect(text()).toContain('In Abrechnungen enthalten');
	});

	it('sagt bei einer Rechnung in keiner Abrechnung «Keine»', () => {
		detail();
		expect(byTestId('invoice-billed-in')!.textContent!.trim()).toBe('Keine');
	});

	it('warnt nur bei einer abgerechneten Rechnung mit Beleg', () => {
		detail({}, [{ start: '2024-01-01', end: '2024-12-31' }]);
		expect(text()).toContain('Zu dieser Rechnung ist kein Beleg gespeichert.');
		expect(byTestId('invoice-document-billed')).toBeNull();
	});

	it('lehnt eine zu grosse Datei ab, bevor sie gesendet wird, und setzt den Fokus auf die Dateiauswahl', async () => {
		const calls = fakeBff(() => [200, {}]);
		detail();
		const input = byTestId<HTMLInputElement>('invoice-document-file-input')!;
		const big = new File([new Uint8Array(11 * 1024 * 1024)], 'scan.pdf');
		Object.defineProperty(input, 'files', { value: [big], configurable: true });
		click('invoice-document-upload-button');
		await settle();
		expect(text()).toContain('Die Datei ist grösser als 10 MB.');
		expect(calls).toEqual([]);
		expect(document.activeElement).toBe(input);
	});

	it('setzt den Fokus auf die Dateiauswahl, wenn keine Datei gewählt ist', async () => {
		detail();
		click('invoice-document-upload-button');
		await settle();
		expect(text()).toContain('Wählen Sie eine Datei.');
		expect(document.activeElement).toBe(byTestId('invoice-document-file-input'));
	});

	it('rät beim Löschen einer abgerechneten Rechnung, den Beleg vorher herunterzuladen (Fachreview M-6)', () => {
		detail({ beleg: { fileName: 'huber-q1.pdf', mimeType: 'application/pdf' } }, [{ start: '2024-01-01', end: '2024-12-31' }]);
		click('invoice-delete-button');
		expect(byTestId('invoice-delete-billed-document-note')!.textContent).toBe(
			'Laden Sie den Beleg vorher herunter, wenn Sie ihn für die Belegeinsicht brauchen.'
		);
		expect(byTestId('invoice-billed-warning')!.textContent).not.toContain('Mieter können den Beleg verlangen.');
	});

	it('sagt beim Beleg, dass erst die Datei gewählt und dann der Knopf gewählt wird (Persona Helga)', () => {
		detail({ beleg: { fileName: 'huber-q1.pdf', mimeType: 'application/pdf' } });
		expect(byTestId('invoice-document-file-help')!.textContent).toContain('Wählen Sie die neue Datei und dann «Beleg ersetzen».');
		document.body.innerHTML = '';
		detail();
		expect(byTestId('invoice-document-file-help')!.textContent).toContain('Wählen Sie die Datei und dann «Beleg hinzufügen».');
	});

	it('zeigt sichtbar, dass der Beleg in einem neuen Tab aufgeht (Persona Helga)', () => {
		detail({ beleg: { fileName: 'huber-q1.pdf', mimeType: 'application/pdf' } });
		const link = byTestId('invoice-document-link')!;
		expect(link.querySelector('.sr-only')).toBeNull();
		// text right beside the label, so both wrap as one, not two columns side by side on a phone (personas Marco, Anna)
		const text = [...link.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent);
		expect(text.join('').replace(/\s+/g, ' ').trim()).toBe('Beleg anzeigen (öffnet in neuem Tab)');
	});

	it('zeigt die Rechnungsnummer', () => {
		detail({ invoiceNumber: 'R-1001' });
		expect(byTestId('invoice-number')!.textContent).toContain('R-1001');
	});

	it('zeigt eine Absage des Backends beim Beleg mit ihrem Text', async () => {
		fakeBff(() => [400, { error: 'x', code: 'DOCUMENT_TYPE_NOT_ALLOWED', params: {} }]);
		detail();
		const input = byTestId<HTMLInputElement>('invoice-document-file-input')!;
		const pdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'r.pdf');
		Object.defineProperty(input, 'files', { value: [pdf], configurable: true });
		click('invoice-document-upload-button');
		await settle();
		expect(text()).toContain('Dwello nimmt nur PDF-, JPG- und PNG-Dateien an.');
	});
});

// #452 Punkt 7 (#379): pro Kategorie und Gebäude ein Verteilschlüssel, vorgeschlagen aus der letzten Rechnung
describe('Verteilschlüssel einer Rechnung', () => {
	const keys = [
		{ id: 'k1', name: 'Nach Fläche' },
		{ id: 'k2', name: 'Pro Zimmer' },
		{ id: 'k3', name: 'Pro Einheit' }
	];
	const latestKeys = [{ buildingId: 'b1', categoryId: 'c1', distributionKeyId: 'k2' }];
	const key = () => byTestId<HTMLSelectElement>('invoice-distribution-key-select')!;
	const newInvoice = (defaultDistributionKeyId = 'k1') =>
		show(NewInvoicePage, {
			data: {
				buildings,
				categories,
				distributionKeys: keys,
				latestKeys,
				llmAvailable: false,
				defaultDistributionKeyId,
				buildingId: '',
				returnTo: null
			}
		} as never);
	const choose = (testid: string, value: string) =>
		fireEvent(byTestId<HTMLSelectElement>(testid)!, 'change', value);

	it('schlägt den Verteilschlüssel der letzten Rechnung derselben Kategorie im Gebäude vor', () => {
		newInvoice();
		choose('invoice-building-select', 'b1');
		choose('invoice-category-select', 'c1');

		expect(key().value).toBe('k2');
	});

	it('schlägt ohne frühere Rechnung den Verteilschlüssel aus den Einstellungen vor', () => {
		newInvoice('k3');
		choose('invoice-building-select', 'b1');
		choose('invoice-category-select', 'c2');

		expect(key().value).toBe('k3');
	});

	// Persona Helga 452 P-1: the proposal of the category chosen before does not stay
	it('nimmt den Vorschlag zurück, wenn die neue Kategorie keinen hat', () => {
		newInvoice('');
		choose('invoice-building-select', 'b1');
		choose('invoice-category-select', 'c1');
		choose('invoice-category-select', 'c2');

		expect(key().value).toBe('');
	});

	it('überschreibt einen selbst gewählten Verteilschlüssel nicht', () => {
		newInvoice();
		choose('invoice-distribution-key-select', 'k3');
		choose('invoice-building-select', 'b1');
		choose('invoice-category-select', 'c1');

		expect(key().value).toBe('k3');
	});

	it('speichert keine Rechnung ohne Verteilschlüssel', () => {
		const calls = fakeBff();
		newInvoice('');
		submit('submit-button');

		expect(text()).toContain('Wählen Sie, wie die Kosten verteilt werden.');
		expect(calls).toEqual([]);
	});

	// #573 (persona Helga 548 P-1 on the upload): the Kategorie brings its Verteilschlüssel, so the field no longer asks for one
	it('nimmt den Fehler am Verteilschlüssel zurück, sobald die gewählte Kategorie ihn mitbringt', async () => {
		fakeBff();
		newInvoice('');
		submit('submit-button');
		expect(text()).toContain('Wählen Sie, wie die Kosten verteilt werden.');

		choose('invoice-building-select', 'b1');
		choose('invoice-category-select', 'c1');
		await settle();

		expect(key().value).toBe('k2');
		expect(text()).not.toContain('Wählen Sie, wie die Kosten verteilt werden.');
	});

	it('nimmt beim Bearbeiten den Fehler am Verteilschlüssel zurück, sobald die gewählte Kategorie ihn mitbringt', async () => {
		fakeBff();
		show(EditInvoicePage, {
			data: {
				invoice: invoice({
					categoryId: 'c3',
					distributionKeyId: undefined,
					distributionKey: undefined
				}),
				buildings,
				categories: [...categories, { id: 'c3', name: 'Lift', isAllowedUtilityCost: true }],
				distributionKeys: keys,
				latestKeys,
				defaultDistributionKeyId: ''
			}
		} as never);
		submit('submit-button');
		expect(text()).toContain('Wählen Sie, wie die Kosten verteilt werden.');

		choose('invoice-category-select', 'c1');
		await settle();

		expect(key().value).toBe('k2');
		expect(text()).not.toContain('Wählen Sie, wie die Kosten verteilt werden.');
	});

	it('schlägt einer Rechnung ohne Verteilschlüssel beim Bearbeiten den Verteilschlüssel vor', () => {
		show(EditInvoicePage, {
			data: {
				invoice: invoice({ distributionKeyId: undefined, distributionKey: undefined }),
				buildings,
				categories,
				distributionKeys: keys,
				latestKeys,
				defaultDistributionKeyId: 'k1'
			}
		} as never);

		expect(key().value).toBe('k2');
		// Fachreview 452-1 V-5: a later berichtigte Abrechnung shares it otherwise than the one sent
		expect(byTestId('invoice-key-missing-note')!.textContent!.trim()).toBe(
			'Diese Rechnung hat noch keinen Verteilschlüssel. Dwello verteilt sie darum gleichmässig pro Wohnung, wie «Pro Einheit». Prüfen Sie den Verteilschlüssel, den Dwello vorschlägt. Speichern Sie die Rechnung, gilt er für Abrechnungen, die Dwello danach erstellt oder neu berechnet; schon erstellte bleiben, wie sie sind.'
		);
	});

	it('lässt beim Bearbeiten den gespeicherten Verteilschlüssel stehen', () => {
		show(EditInvoicePage, {
			data: {
				invoice: invoice({ distributionKeyId: 'k3' }),
				buildings,
				categories,
				distributionKeys: keys,
				latestKeys,
				defaultDistributionKeyId: 'k1'
			}
		} as never);

		expect(key().value).toBe('k3');
	});
});

