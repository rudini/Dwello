import { describe, expect, it } from 'vitest';
import { row } from '$lib/ui/ResultList.svelte';
import ApartmentRow from '../routes/apartments/ApartmentRow.svelte';
import ApartmentsByFloor from '../routes/buildings/[id]/ApartmentsByFloor.svelte';
import ContractRow from '../routes/contracts/ContractRow.svelte';
import DocumentItem from '../routes/documents/DocumentItem.svelte';
import InvoiceRow from '../routes/invoices/InvoiceRow.svelte';
import InvoiceItems from '../routes/invoices/InvoiceItems.svelte';
import StatementRow from '../routes/statements/StatementRow.svelte';
import TenantRow from '../routes/tenants/TenantRow.svelte';
import TenantDocumentRow from '../routes/tenants/[id]/TenantDocumentRow.svelte';
import { byTestId, show } from './helpers/dom';

const part = (item: HTMLElement, classes: string) =>
	[...item.querySelectorAll<HTMLElement>('*')].find((el) =>
		classes.split(' ').every((name) => el.classList.contains(name))
	);
const text = (el: HTMLElement | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();

const tenant = {
	id: 't1',
	firstName: 'Anna',
	lastName: 'Keller',
	email: 'anna.keller@example.ch',
	phone: '+41 79 555 01 02',
	currentApartment: '2.01',
	currentBuilding: 'Ahornhof',
	isActive: true
};
const contract = {
	id: 'c1',
	tenantName: 'Anna Keller',
	apartmentNumber: '2.01',
	buildingName: 'Ahornhof',
	status: 'active',
	startDate: '2024-01-01',
	endDate: null,
	baseRent: '1500',
	totalRent: 1750,
	missingStatement: true
};
const invoice = {
	id: 'i1',
	billingEntity: 'Hauswart AG',
	description: 'Hauswartung März',
	buildingName: 'Ahornhof',
	invoiceDate: '2025-03-12',
	category: { name: 'Hauswartung' },
	amount: 420,
	isValidUtilityCost: true,
	categorizationStatus: 'manual'
};
const statement = {
	id: 's1',
	tenantName: 'Anna Keller',
	statementNumber: 'NK-2024-001',
	buildingName: 'Ahornhof',
	apartmentUnit: '2.01',
	rentalStart: '2024-01-01',
	rentalEnd: '2024-12-31',
	rentalDays: 366,
	balance: 120.5,
	status: 'sent',
	pdfGeneratedAt: '2025-02-01'
};
const apartment = {
	id: 'a1',
	number: '2.01',
	buildingName: 'Ahornhof',
	floor: 2,
	rooms: 3.5,
	area: 70,
	status: 'vacant'
};
const letter = {
	id: 'd1',
	tenantId: 't1',
	statementId: 's1',
	type: 'reminder',
	title: 'Zahlungserinnerung',
	fileName: 'zahlungserinnerung.pdf',
	channel: 'letter',
	status: 'to_send',
	sentAt: null,
	deliveryError: null,
	createdAt: '2025-03-01T00:00:00Z',
	tenantName: 'Anna Keller',
	statementNumber: 'NK-2024-001'
};

// #1626: every list shows its records in the one row of `ResultList`
describe('Zeilen der Listen', () => {
	it('zeigt einen Mieter mit Name, Wohnung und Status, E-Mail und Telefon je auf einer Zeile', () => {
		show(TenantRow, { tenant } as never);
		const item = byTestId('tenant-card-t1')!;
		expect(item.className).toBe(row.item);
		const name = part(item, row.name)!;
		expect(text(name.querySelector('a')!)).toBe('Anna Keller');
		const [email, phone] = [...name.querySelectorAll('span')];
		expect(text(email)).toBe('anna.keller@example.ch');
		expect(text(phone)).toBe('+41 79 555 01 02');
		expect(phone.classList.contains('whitespace-nowrap')).toBe(true);
		expect(text(part(item, row.context))).toBe('2.01 · Ahornhof');
		expect(text(part(item, row.status))).toBe('Aktiv');
	});

	it('hält bei einem Mieter ohne Mietvertrag die Spalte des Status frei', () => {
		show(TenantRow, { tenant: { ...tenant, isActive: false } } as never);
		const status = byTestId('tenant-card-t1')!.lastElementChild as HTMLElement;
		expect(status.className).toBe(row.status);
		expect(text(status)).toBe('');
	});

	it('zeigt einen Mietvertrag mit Mieter, Dauer, Beträgen und Status in dieser Reihenfolge', () => {
		show(ContractRow, { contract } as never);
		const item = byTestId('contract-row-c1')!;
		expect(item.className).toBe(row.item);
		const parts = [...item.children] as HTMLElement[];
		expect(text(parts[0])).toBe('Anna Keller Wohnung 2.01 · Ahornhof');
		expect(parts[1].className).toContain(row.context);
		expect(text(parts[1])).toContain('01.01.2024');
		expect(
			parts[1].querySelector('[data-testid="contract-missing-statement-badge"]')
		).not.toBeNull();
		expect(parts[2].className).toContain(row.amounts);
		expect(text(parts[2])).toContain('Nettomiete CHF 1’500.00');
		expect(parts[3].className).toBe(row.status);
		expect(text(parts[3])).toBe('Laufend');
	});

	it('zeigt eine Rechnung mit Kategorie auf eigener Zeile und «Bearbeiten» neben den Merkmalen', () => {
		show(InvoiceRow, { invoice } as never);
		const item = byTestId('invoice-row-i1')!;
		expect(item.className).toBe(row.item);
		const parts = [...item.children] as HTMLElement[];
		expect(parts[0].className).toContain(row.name);
		expect(parts[1].className).toBe(row.contextLine);
		expect(parts[2].className).toContain(row.amount);
		expect(parts[3].className).toBe(row.status);
		expect(parts[3].querySelectorAll('[data-testid^="invoice-"]')).toHaveLength(2);
		expect(parts[4].className).toContain(row.action);
		expect(text(parts[4])).toBe('Bearbeiten');
	});

	it('überschreibt die Spalten der Rechnungen, wo die Liste breit ist, nur für das Auge', () => {
		show(InvoiceItems, { invoices: [invoice], grouped: false } as never);
		const heads = byTestId('invoice-column-heads')!;
		expect(heads.getAttribute('aria-hidden')).toBe('true');
		expect(heads.classList.contains('hidden')).toBe(true);
		expect(heads.classList.contains('@4xl:flex')).toBe(true);
		expect(([...heads.children] as HTMLElement[]).map(text)).toEqual([
			'Rechnungssteller',
			'Kategorie',
			'Betrag',
			'Status',
			''
		]);
		// each head as wide as its column
		const widths = (el: Element) =>
			[...el.classList].filter((name) => /^@4xl:(w-|basis-)/.test(name));
		const cells = [...byTestId('invoice-row-i1')!.children];
		[...heads.children].forEach((head, i) => expect(widths(head)).toEqual(widths(cells[i])));
	});

	it('zeigt eine Nebenkostenabrechnung mit Saldo, Status und ihren Aktionen', () => {
		show(StatementRow, { statement, onmarkpaid: () => {} } as never);
		const item = byTestId('statement-row-s1')!;
		expect(item.className).toBe(row.item);
		const parts = [...item.children] as HTMLElement[];
		expect(parts[0].className).toBe(row.name);
		expect(text(parts[0])).toContain('Ahornhof, Wohnung 2.01');
		expect(parts[1].className).toContain(row.amount);
		expect(text(parts[1])).toContain('CHF 120.50');
		expect(parts[2].className).toBe(row.status);
		expect(parts[3].className).toContain(row.action);
		expect(parts[3].querySelector('[data-testid="statement-pdf-link"]')).not.toBeNull();
	});

	it('zeigt eine Wohnung als Zeile mit Gebäude, Eckdaten und Mietstatus', () => {
		show(ApartmentRow, { apartment } as never);
		const item = byTestId('apartment-card-a1')!;
		expect(item.className).toBe(row.item);
		const parts = [...item.children] as HTMLElement[];
		expect(parts[0].className).toBe(row.name);
		expect(text(parts[0])).toBe('Wohnung 2.01 Ahornhof');
		expect(parts[1].className).toContain(row.context);
		expect(([...parts[1].querySelectorAll('li')] as HTMLElement[]).map(text)).toEqual([
			'2. OG',
			'3.5 Zimmer',
			'70 m²'
		]);
		expect(parts[2].className).toBe(row.status);
		expect(text(parts[2])).toBe('Leer');
	});

	it('zeigt die Wohnungen eines Gebäudes in denselben Zeilen', () => {
		show(ApartmentsByFloor, { apartments: [apartment] } as never);
		const item = byTestId('apartment-row-a1')!;
		expect(item.className).toBe(row.item);
		expect(item.parentElement!.classList.contains('@container')).toBe(true);
		const parts = [...item.children] as HTMLElement[];
		expect(parts[0].className).toBe(row.name);
		expect(text(parts[0])).toBe('Wohnung 2.01');
		expect(parts[1].className).toContain(row.context);
		expect(parts[2].className).toBe(row.status);
		expect(text(parts[2])).toBe('Leer');
	});

	// #1646: a document has no page of its own, so its row is no link and does not light up; the parts are the same
	it.each([
		['Dokumente', DocumentItem, { document: letter, showTenant: true }],
		['Dokumente eines Mieters', TenantDocumentRow, { document: letter, ondelete: () => {} }]
	])('zeigt einen Brief unter «%s» mit Name, Versandstatus und Aktionen', (_, component, props) => {
		show(component as never, props as never);
		const item = byTestId('document-row')!;
		expect(item.className).toBe(row.plain);
		const parts = [...item.children] as HTMLElement[];
		expect(parts.map((el) => el.className)).toEqual([row.name, row.status, row.action]);
		expect(text(parts[0])).toContain('Zahlungserinnerung · NK-2024-001');
		expect(text(parts[0])).toContain('01.03.2025');
		expect(text(parts[1])).toBe('Zu versenden');
		expect(parts[1].querySelector('[data-testid="document-status"]')).not.toBeNull();
		expect(parts[2].querySelector('[data-testid="document-pdf-link"]')).not.toBeNull();
	});

	it('hält bei einem Dokument ohne Versandstatus die Spalte des Status frei', () => {
		show(DocumentItem, { document: { ...letter, type: 'upload', status: null } } as never);
		const status = byTestId('document-row')!.children[1] as HTMLElement;
		expect(status.className).toBe(row.status);
		expect(text(status)).toBe('');
	});

	it('behält den Hinweis auf eine nicht zugestellte E-Mail beim Text der Zeile', () => {
		show(DocumentItem, {
			document: {
				...letter,
				channel: 'email',
				deliveryError: 'bounced',
				tenantEmail: 'anna@example.com'
			}
		} as never);
		const name = byTestId('document-row')!.children[0] as HTMLElement;
		expect(name.className).toBe(row.name);
		expect(name.children.length).toBeGreaterThan(2);
	});

	it('lässt eine Zeile ohne eigene Seite beim Überfahren ruhig, sonst wie jede Zeile', () => {
		expect(row.item).toBe(`${row.plain} hover:bg-sunken`);
	});
});
