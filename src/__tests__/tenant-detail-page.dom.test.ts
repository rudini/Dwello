import { describe, it, expect, vi } from 'vitest';

// enhance as SvelteKit wires it: the test plays the server's answer to an action of the page
const actions = vi.hoisted(() => new Map<string, (input: { formData: FormData }) => unknown>());
// the page a delete leads to (#1047): the test plays the action's answer, no router behind it
vi.mock('$app/navigation', async (original) => ({ ...(await original<object>()), goto: vi.fn() }));
vi.mock('$app/forms', () => ({
	enhance: (form: HTMLFormElement, submit: (input: { formData: FormData }) => unknown) => {
		actions.set(form.getAttribute('action')!, submit);
		return { destroy() {} };
	}
}));
async function redirectAfter(action: string) {
	const after = actions.get(action)!({ formData: new FormData() }) as (input: unknown) => Promise<void>;
	await after({ update: async () => {}, result: { type: 'redirect' } });
}

import TenantPage from '../routes/tenants/[id]/+page.svelte';
import { flushSync } from 'svelte';
import { get } from 'svelte/store';
import { toasts } from '$lib/stores';
import { allByTestId, byTestId, click, show } from './helpers/dom';
import { reactiveProps } from './helpers/reactive-props.svelte';
import documentList from '../../tests/contracts/documents.json';

const tenant = {
	id: 't1',
	firstName: 'Lea',
	lastName: 'Frei',
	email: 'lea@example.ch',
	phone: null,
	language: 'fr',
	address: 'Ahornweg 3',
	postalCode: '8400',
	city: 'Winterthur',
	correspondenceChannel: 'letter'
};
const history = (
	id: string,
	apartment: string,
	startDate: string,
	endDate: string | null,
	status: string
) => ({
	id,
	tenantName: 'Lea Frei',
	apartment,
	period: 'alt',
	monthlyTotal: 950,
	status,
	startDate,
	endDate
});
const document_ = {
	id: 'd1',
	title: 'Zahlungserinnerung',
	statementNumber: 'NK-2024-001',
	createdAt: '2025-03-01',
	channel: 'letter',
	status: 'to_send',
	deliveryError: null
};

// as the backend lists it (00:30 on 14.10. in Switzerland)
const [upload] = documentList.data;

function open(
	contracts: unknown[] = [],
	form: unknown = null,
	documents: unknown[] = [document_],
	demo = false,
	formerDocuments: unknown = null,
	anonymisableFrom: string | null = null,
	anonymisable = false, // whether that day has come, the backend says (#815)
	role = 'administrator' // #1527: of the signed-in user
) {
	// reactive, as SvelteKit refreshes `data` after an action
	const props = reactiveProps({
		data: {
			tenant: { ...tenant, anonymisableFrom, anonymisable },
			rental: {
				contractId: 'c2',
				apartmentId: 'a2',
				apartment: 'Wohnung 2.01',
				building: 'Ulmenhof',
				monthlyTotal: 950,
				startDate: '2099-11-01',
				upcoming: true
			},
			contractHistory: contracts,
			documents,
			demo,
			formerDocuments,
			user: { role }
		},
		form
	});
	show(TenantPage, props as never);
	return props;
}

const text = (testid: string) => byTestId(testid)!.textContent!.replace(/\s+/g, ' ').trim();

describe('Mieterdetail', () => {
	// #1625: the template of the detail pages
	const columnOf = (element: Element | null) =>
		element!.closest('[data-testid="detail-main"], [data-testid="detail-side"]')?.getAttribute('data-testid');
	it('zeigt Mietverträge und Dokumente in der breiten Spalte, Kontakt und Mietverhältnis in der schmalen', () => {
		open();
		expect(columnOf(byTestId('contract-history-empty'))).toBe('detail-main');
		expect(columnOf(byTestId('tenant-documents'))).toBe('detail-main');
		expect(columnOf(byTestId('tenant-email-link'))).toBe('detail-side');
		expect(columnOf(byTestId('tenant-rental-apartment'))).toBe('detail-side');
		expect(byTestId('detail-side')!.nextElementSibling).toBe(byTestId('detail-main'));
	});

	// at a tablet's width the row stood on one line by the window's width and cut its amount off
	it('stellt einen Mietvertrag nach der Breite der Karte auf eine Zeile, nicht nach der des Fensters', () => {
		open([history('c1', 'Wohnung 1.01', '2020-01-01', null, 'active')]);
		const row = byTestId('contract-history-row')!;
		expect(row.className.split(' ')).toEqual(expect.arrayContaining(['flex-col', '@2xl:flex-row']));
		expect(row.className).not.toMatch(/(^| )sm:/);
		expect(row.closest('.\\@container')).not.toBeNull();
	});

	it('gibt den Links der E-Mail und der Wohnung je eine Zeile von 48 px', () => {
		open();
		for (const link of [byTestId('tenant-email-link')!, byTestId('tenant-rental-apartment')!.querySelector('a')!]) {
			expect(link.className.split(' ')).toEqual(expect.arrayContaining(['inline-flex', 'min-h-12', 'items-center']));
		}
		// a long address breaks inside its row; Firefox widened the page with it at 390 px
		expect(byTestId('tenant-email-link')!.classList.contains('break-all')).toBe(true);
	});

	it('nennt die künftige Wohnung mit Einzug und Miete', () => {
		open();
		expect(text('tenant-rental-apartment')).toBe('Wohnung 2.01');
		expect(byTestId('tenant-rental-apartment-link')!.getAttribute('href')).toBe('/apartments/a2');
		expect(text('tenant-rental-start')).toBe('01.11.2099');
		expect(text('tenant-rental-rent')).toBe('CHF 950.00');
		expect(document.body.textContent).toContain('Einzug am');
	});

	// #435, domain review F-3: what the file holds, the 30 days, other persons' data and to whom it goes
	it('lädt die Daten des Mieters herunter und sagt vorher, was dabei zu beachten ist', () => {
		open();
		const button = byTestId('tenant-export-button')!;
		expect(button.getAttribute('href')).toBe('/tenants/t1/export');
		expect(button.hasAttribute('download')).toBe(true);
		expect(button.textContent!.trim()).toBe('Daten exportieren');
		expect(text('tenant-export-help')).toBe(
			'Lädt alles, was Dwello über diesen Mieter speichert, als ZIP-Datei herunter: Kontaktdaten, Mietverträge, Abrechnungen, Mahnungen und Dokumente. Verlangt ein Mieter seine Daten (Art. 28 DSG), geben Sie ihm diese Datei innert 30 Tagen. Prüfen Sie vorher, ob Dokumente oder Notizen Daten anderer Personen enthalten. Geben Sie die Datei nur dem Mieter selbst.'
		);
		expect(button.getAttribute('aria-describedby')).toBe(byTestId('tenant-export-help')!.id);
	});

	// #1527: exports are the Administrators' (#1515); the backend refuses a Verwalter too
	it('bietet einem Verwalter keinen Export der Daten an', () => {
		open([], null, [document_], false, null, null, false, 'manager');
		expect(text('tenant-channel')).toBeTruthy(); // the page is shown
		expect(byTestId('tenant-export-button')).toBeNull();
	});

	it('zeigt Korrespondenzkanal und Sprache', () => {
		open();
		expect(text('tenant-channel')).toBe('Per Brief');
		expect(text('tenant-language')).toBe('Französisch');
	});

	it('führt die Mietverträge mit Status aus den Daten, einen künftigen ab seinem Beginn', () => {
		open([
			history('c2', 'Wohnung 2.01', '2099-11-01', null, 'future'),
			history('c1', 'Wohnung 1.01', '2015-01-01', '2019-12-31', 'ended')
		]);
		const rows = allByTestId('contract-history-row').map((row) =>
			row.textContent!.replace(/\s+/g, ' ')
		);
		expect(rows[0]).toMatch(/Wohnung 2\.01.*Künftig.*ab 01\.11\.2099, unbefristet/);
		expect(rows[1]).toMatch(/Wohnung 1\.01.*Beendet.*01\.01\.2015 – 31\.12\.2019/);
		expect(rows.join()).not.toContain('heute');
		const link = allByTestId('contract-history-link')[1];
		expect(link.getAttribute('href')).toBe('/contracts/c1');
		// the apartment link above says "Wohnung 1.01" too: this one names the contract
		expect(link.textContent!.trim()).toBe('Mietvertrag Wohnung 1.01');
	});

	it('nennt Dokumente mit Versandstatus und einem PDF-Link, der das Dokument nennt', () => {
		open();
		expect(text('tenant-documents')).toContain('Zahlungserinnerung · NK-2024-001');
		expect(text('document-status')).toBe('Zu versenden');
		expect(byTestId('document-pdf-link')!.getAttribute('aria-label')).toContain('Zahlungserinnerung');
	});

	it('lässt einen Mieter mit Mietverträgen nicht löschen und sagt warum', () => {
		open([history('c1', 'Wohnung 1.01', '2015-01-01', '2019-12-31', 'ended')]);
		click('tenant-delete-button');
		expect(byTestId('tenant-delete-confirm')).toBeNull();
		expect(byTestId('dialog-cancel')!.textContent!.trim()).toBe('Schliessen');
		// #1258: der Titel sagt die Absage, darunter der Grund und was zu tun ist
		expect(document.querySelector('[role=dialog] h2')!.textContent).toBe(
			'Lea Frei kann nicht gelöscht werden'
		);
		const dialog = document.querySelector('[role=dialog]')!.textContent;
		expect(dialog).toContain('Zu diesem Mieter ist mindestens ein Mietvertrag erfasst.');
		expect(dialog).toContain(
			'Wurde ein Mietvertrag irrtümlich erfasst, löschen Sie ihn auf seiner Seite.'
		);
	});

	it('bestätigt das Löschen mit dem Namen des Mieters', async () => {
		toasts.set([]);
		open();
		click('tenant-delete-button');
		await redirectAfter('?/delete');
		expect(get(toasts).map((toast) => toast.message)).toEqual(['Mieter «Lea Frei» gelöscht']);
	});

	it('zeigt den Grund, wenn das Löschen abgelehnt wurde', () => {
		open([], { error: 'Mieter mit Mietverträgen können nicht gelöscht werden.' });
		expect(document.querySelector('[role=dialog]')!.textContent).toContain(
			'Mieter mit Mietverträgen können nicht gelöscht werden.'
		);
	});

	// #969 (Fachreview 969-1 V-1): ohne Weg und Versandstatus, nicht zu löschen
	it('nennt ein PDF vor der Änderung mit Erstellungsdatum, ohne Versandstatus', () => {
		open([], null, [{ ...upload, type: 'pdf_before_change', status: null, channel: null }]);
		const row = byTestId('document-row')!.textContent!.replace(/\s+/g, ' ');
		expect(row).toContain('Erstellt am 14.10.2026');
		expect(byTestId('document-status')).toBeNull();
		expect(byTestId('document-delete-button')).toBeNull();
	});

	it('nennt ein hochgeladenes Dokument mit Datum, Uhrzeit und Datei, ohne Versandstatus', () => {
		open([], null, [upload]);
		const row = byTestId('document-row')!.textContent!.replace(/\s+/g, ' ');
		expect(row).toContain('Ausweiskopie');
		// #677 (decision 3): two uploads of the same file differ in their time
		expect(row).toContain('Hochgeladen am 14.10.2026 um 00:30, Datei «ausweis.jpg»');
		expect(byTestId('document-status')).toBeNull();
		expect(byTestId('document-delete-button')!.getAttribute('aria-label')).toBe('Löschen: Ausweiskopie');
	});

	// #449 (Fachreview N-2): dieselbe Zeile wie unter «Dokumente», sonst druckt der Verwalter den Brief doch aus
	it('nennt bei der Mahnung einer bezahlten Abrechnung, dass sie nicht mehr hinausgeht', () => {
		open([], null, [{ ...document_, status: 'to_send', notToSend: 'paid' }]);

		expect(text('document-status')).toBe('Nicht mehr versenden: Abrechnung bezahlt');
	});

	it('bietet bei einer Mahnung kein Löschen an', () => {
		open();
		expect(byTestId('document-row')).not.toBeNull();
		expect(byTestId('document-delete-button')).toBeNull();
	});

	it('sagt am Feld, welche Dateien Dwello annimmt und dass Kopien von Ausweisen gelöscht werden sollen', () => {
		open([], null, []);
		expect(text('tenant-documents-empty')).toBe('Noch keine Dokumente.');
		const form = byTestId('tenant-document-upload')!.textContent!;
		expect(form).toContain('PDF, JPG oder PNG, höchstens 10 MB.');
		expect(form).toContain('Löschen Sie Ausweiskopien und Betreibungsauszüge');
		expect(form).toContain('Ohne Titel heisst das Dokument wie die Datei, ohne Endung.');
		expect(byTestId('tenant-document-demo')).toBeNull();
	});

	it('warnt in der öffentlichen Demo, dass alle Besucher die Dateien sehen', () => {
		open([], null, [], true);
		expect(text('tenant-document-demo')).toContain('Alle Besucher sehen die Dateien');
	});

	it('zeigt eine Ablehnung am Feld und behält den Titel', () => {
		open([], { title: 'Scan', uploadError: 'Die Datei ist grösser als 10 MB.' }, []);
		expect(text('form-error')).toBe('Die Datei ist grösser als 10 MB.');
		expect(byTestId<HTMLInputElement>('tenant-document-title-input')!.value).toBe('Scan');
	});

	it('meldet ein gescheitertes Hochladen und behält den Titel', async () => {
		open([], null, []);
		const title = byTestId<HTMLInputElement>('tenant-document-title-input')!;
		title.value = 'Betreibungsauszug';
		title.dispatchEvent(new Event('input', { bubbles: true }));
		const after = actions.get('?/upload')!({ formData: new FormData() }) as (input: unknown) => Promise<void>;
		const update = vi.fn();
		await after({ update, result: { type: 'error', error: new Error('500') } });
		flushSync();
		expect(text('form-error')).toContain(
			'Das Dokument wurde nicht gespeichert, weil Dwello nicht geantwortet hat. Wählen Sie noch einmal «Dokument hochladen».'
		);
		expect(title.value).toBe('Betreibungsauszug');
		expect(update).not.toHaveBeenCalled();
		// not the file's fault: announced as an alert, the focus on the button that sends again; the file stays valid
		expect(byTestId('form-error')!.getAttribute('role')).toBe('alert');
		expect(byTestId('tenant-document-file-input')!.getAttribute('aria-invalid')).toBeNull();
		await vi.waitFor(() => expect(document.activeElement).toBe(byTestId('tenant-document-upload-button')));
	});

	// #1262 (Sven P-3, Helga): eine Änderung während des Hochladens käme nicht mehr mit
	it('sperrt Datei und Titel während des Hochladens, mit dem Fokus auf dem Knopf, und gibt sie danach frei', async () => {
		open([], null, []);
		const title = byTestId<HTMLInputElement>('tenant-document-title-input')!;
		const file = byTestId<HTMLInputElement>('tenant-document-file-input')!;
		title.focus(); // sent with Enter in the title
		const after = actions.get('?/upload')!({ formData: new FormData() }) as (
			input: unknown
		) => Promise<void>;
		flushSync();
		expect([title.disabled, file.disabled]).toEqual([true, true]);
		// not lost with the locked field (code review 1262 C-1)
		expect(document.activeElement).toBe(byTestId('tenant-document-upload-button'));
		await after({ update: vi.fn(), result: { type: 'error', error: new Error('500') } });
		flushSync();
		expect([title.disabled, file.disabled]).toEqual([false, false]);
	});

	// #489 (#455): der Knopf des Browsers spricht die Sprache des Browsers; ein eigener Knopf spricht die der Oberfläche
	it('bietet die Datei des Dokuments mit einem eigenen Knopf an und nennt die gewählte Datei', () => {
		open();
		const input = byTestId<HTMLInputElement>('tenant-document-file-input')!;
		const choose = byTestId('tenant-document-file-choose')!;
		expect(choose.textContent!.trim()).toBe('Datei auswählen');
		expect(choose.closest('label')!.htmlFor).toBe(input.id);
		expect(input.classList).toContain('sr-only');
		expect(input.name).toBe('file');
		expect(text('tenant-document-file-chosen')).toBe('Keine Datei ausgewählt');
		Object.defineProperty(input, 'files', { value: [new File(['%PDF-'], 'betreibung.pdf')], configurable: true });
		input.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(text('tenant-document-file-chosen')).toBe('betreibung.pdf');
	});

	it('meldet ein hochgeladenes Dokument', async () => {
		toasts.set([]);
		open([], null, []);
		const input = byTestId<HTMLInputElement>('tenant-document-file-input')!;
		Object.defineProperty(input, 'files', { value: [new File(['%PDF-'], 'ausweis.pdf')], configurable: true });
		input.dispatchEvent(new Event('change', { bubbles: true }));
		const after = actions.get('?/upload')!({ formData: new FormData() }) as (input: unknown) => Promise<void>;
		await after({ update: async () => {}, result: { type: 'success', data: { uploaded: 'Ausweiskopie' } } });
		expect(get(toasts).map((toast) => toast.message)).toEqual(['Dokument «Ausweiskopie» hochgeladen']);
		// the form is empty again: the file chosen goes too (code review 489 C-1)
		flushSync();
		expect(text('tenant-document-file-chosen')).toBe('Keine Datei ausgewählt');
		// stays where it was: at the form, below the new document
		await vi.waitFor(() => expect(document.activeElement).toBe(byTestId('tenant-document-file-input')));
	});

	it('nennt beim Löschen eines Dokuments seine Folge und meldet es danach', async () => {
		toasts.set([]);
		open([], null, [upload]);
		click('document-delete-button');
		expect(text('document-delete-message')).toBe(
			'Dokument «Ausweiskopie» wird endgültig gelöscht. Das lässt sich nicht rückgängig machen.'
		);
		const after = actions.get('?/deleteDocument')!({ formData: new FormData() }) as (input: unknown) => Promise<void>;
		await after({ update: async () => {}, result: { type: 'success' } });
		flushSync();
		expect(get(toasts).map((toast) => toast.message)).toEqual(['Dokument «Ausweiskopie» gelöscht']);
		await vi.waitFor(() => expect(document.activeElement).toBe(byTestId('tenant-documents')));
	});

	// #1181 (Helga H-1, Sven S-4): two uploads with the same title, here of one file in one minute, differ by a running
	// number in upload order: in the row, the names of its link and button, the delete question and the toast
	it('nummeriert zwei Dokumente mit demselben Titel bis in die Löschfrage', async () => {
		toasts.set([]);
		const newer = {
			...upload,
			id: 'u2',
			createdAt: upload.createdAt.replace(':00.000Z', ':59.000Z')
		};
		open([], null, [newer, upload]);
		const [first, second] = allByTestId('document-row');
		expect(first.querySelector('p')!.textContent).toBe('Ausweiskopie (2 von 2)');
		expect(second.querySelector('p')!.textContent).toBe('Ausweiskopie (1 von 2)');
		expect(allByTestId('document-pdf-link').map((link) => link.getAttribute('aria-label'))).toEqual(
			['Datei herunterladen: Ausweiskopie (2 von 2)', 'Datei herunterladen: Ausweiskopie (1 von 2)']
		);
		expect(
			allByTestId('document-delete-button').map((button) => button.getAttribute('aria-label'))
		).toEqual(['Löschen: Ausweiskopie (2 von 2)', 'Löschen: Ausweiskopie (1 von 2)']);
		allByTestId('document-delete-button')[0].click();
		flushSync();
		expect(text('document-delete-message')).toBe(
			'Dokument «Ausweiskopie (2 von 2)» wird endgültig gelöscht. Das lässt sich nicht rückgängig machen.'
		);
		const after = actions.get('?/deleteDocument')!({ formData: new FormData() }) as (
			input: unknown
		) => Promise<void>;
		await after({ update: async () => {}, result: { type: 'success' } });
		flushSync();
		expect(get(toasts).map((toast) => toast.message)).toEqual([
			'Dokument «Ausweiskopie (2 von 2)» gelöscht'
		]);
	});

	it('sagt, dass hochgeladene Dokumente mit dem Mieter gelöscht werden', () => {
		open([], null, [upload]);
		click('tenant-delete-button');
		expect(text('delete-dialog-message')).toBe(
			'Lea Frei wird endgültig gelöscht, zusammen mit den hochgeladenen Dokumenten. Das lässt sich nicht rückgängig machen.'
		);
	});

	// #459 (#332): «Mieter anonymisieren» 10 years after the end of the year of the last event
	it('bietet nach Ablauf der Aufbewahrung an, den Mieter zu anonymisieren, und nennt die Folge', () => {
		open([], null, [], false, null, '2025-01-01', true);

		expect(text('tenant-anonymise-help')).toBe(
			'Seit dem Ende des Jahres 2014 sind 10 Jahre vergangen: Damals endete der letzte Mietvertrag oder ging die letzte Abrechnung oder Mahnung an Lea Frei. Läuft noch eine Betreibung oder ein Verfahren, warten Sie damit.'
		);
		expect(byTestId('tenant-anonymise-button')!.getAttribute('aria-describedby')).toBe(
			byTestId('tenant-anonymise-help')!.id
		);
		click('tenant-anonymise-button');
		flushSync();
		expect(text('tenant-anonymise-message')).toBe(
			'Name, Kontaktdaten und Dokumente von Lea Frei werden endgültig entfernt. Die Beträge der Abrechnungen bleiben.'
		);
		expect(document.querySelector('form[action="?/anonymise"]')).not.toBeNull();
		expect(byTestId('tenant-anonymise-from')).toBeNull();
	});

	it('nennt vor Ablauf der Aufbewahrung den Tag, ab dem der Mieter anonymisiert werden kann', () => {
		open([], null, [], false, null, '2036-01-01');

		expect(text('tenant-anonymise-from')).toBe('Anonymisieren können Sie Lea Frei ab dem 01.01.2036.');
		expect(byTestId('tenant-anonymise-button')).toBeNull();
	});

	it('nennt den Tag, solange das Backend das Anonymisieren noch nicht erlaubt', () => {
		open([], null, [], false, null, '2025-01-01', false);

		expect(text('tenant-anonymise-from')).toBe('Anonymisieren können Sie Lea Frei ab dem 01.01.2025.');
		expect(byTestId('tenant-anonymise-button')).toBeNull();
	});

	it('bietet das Anonymisieren nicht an, solange ein Mietvertrag läuft', () => {
		open([], null, [], false, null, null);

		expect(byTestId('tenant-anonymise-from')).toBeNull();
		expect(byTestId('tenant-anonymise-button')).toBeNull();
	});

	// No scenario: only a change between loading the page and confirming (another tab, as for #522) or the server's
	// clock reaches a refusal (code review #459 C-3)
	it('nennt im Dialog, warum der Mieter nicht anonymisiert wurde', () => {
		open([], { anonymiseError: 'Diesen Mieter können Sie erst ab dem 01.01.2036 anonymisieren.' }, [], false, null, '2025-01-01', true);
		click('tenant-anonymise-button');
		flushSync();

		expect(allByTestId('form-error').map((alert) => alert.textContent)).toContainEqual(
			expect.stringContaining('Diesen Mieter können Sie erst ab dem 01.01.2036 anonymisieren.')
		);
	});

	it('meldet das Anonymisieren mit dem bisherigen Namen', async () => {
		open([], null, [], false, null, '2025-01-01', true);
		click('tenant-anonymise-button');

		const after = actions.get('?/anonymise')!({ formData: new FormData() }) as (input: unknown) => Promise<void>;
		await after({ update: async () => {}, result: { type: 'success' } });
		flushSync();

		expect(get(toasts).map((toast) => toast.message)).toContain('Mieter «Lea Frei» anonymisiert');
	});

	it('lehnt eine Datei über 10 MB ab, bevor sie gesendet wird', async () => {
		open([], null, []);
		const formData = new FormData();
		formData.set('file', new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'scan.pdf'));
		const cancel = vi.fn();
		actions.get('?/upload')!({ formData, cancel } as never);
		flushSync();
		expect(cancel).toHaveBeenCalled();
		expect(text('form-error')).toBe(
			'Die Datei ist grösser als 10 MB. Wählen Sie eine kleinere Datei oder verkleinern Sie den Scan.'
		);
		await vi.waitFor(() => expect(document.activeElement).toBe(byTestId('tenant-document-file-input')));
	});

	// #677 (decisions 1, 2, V-2): the same file name among this tenant's uploads; the hint names the newest of them
	it('weist beim Wählen einer schon hochgeladenen Datei auf deren neuestes Dokument hin', () => {
		open([], null, [
			{ ...upload, id: 'u1', title: 'Ausweis alt', createdAt: '2026-01-05T09:00:00.000Z' },
			{ ...upload, id: 'u2', title: 'Ausweis neu', createdAt: '2026-10-13T22:30:00.000Z' },
			{ ...upload, id: 'u3', title: 'Ausweis mittel', createdAt: '2026-05-20T09:00:00.000Z' },
			{ ...upload, id: 'u4', title: 'Mietvertrag', fileName: 'vertrag.pdf' }
		]);
		const input = byTestId<HTMLInputElement>('tenant-document-file-input')!;
		const choose = (name: string) => {
			Object.defineProperty(input, 'files', { value: [new File(['x'], name)], configurable: true });
			input.dispatchEvent(new Event('change', { bubbles: true }));
			flushSync();
		};
		choose('scan.pdf');
		expect(byTestId('tenant-document-file-duplicate')).toBeNull();
		choose('ausweis.jpg');
		expect(text('tenant-document-file-duplicate')).toBe(
			'Eine Datei «ausweis.jpg» haben Sie schon am 14.10.2026 hochgeladen, als Dokument «Ausweis neu». Laden Sie sie nur hoch, wenn es eine neue Fassung ist.'
		);
		// only a hint: the upload is still offered (decision 2)
		expect(byTestId<HTMLButtonElement>('tenant-document-upload-button')!.disabled).toBe(false);
	});

	// #1181 (code review C-2): of two uploads with the same title, the hint names the newest as its row does
	it('nennt im Hinweis auf eine schon hochgeladene Datei das Dokument mit seiner Nummer', () => {
		open([], null, [{ ...upload, id: 'u1', createdAt: '2026-01-05T09:00:00.000Z' }, upload]);
		const input = byTestId<HTMLInputElement>('tenant-document-file-input')!;
		Object.defineProperty(input, 'files', {
			value: [new File(['x'], upload.fileName)],
			configurable: true
		});
		input.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(text('tenant-document-file-duplicate')).toContain(
			'als Dokument «Ausweiskopie (2 von 2)»'
		);
	});

	// #677 (persona Sven S-2): the hint appears while the focus is on the file field; a status there before says it
	it('sagt den Hinweis auf eine schon hochgeladene Datei an', () => {
		open([], null, [upload]);
		const status = byTestId('tenant-document-file-duplicate-status')!;
		expect(status.getAttribute('role')).toBe('status');
		expect(status.textContent!.trim()).toBe('');
		const input = byTestId<HTMLInputElement>('tenant-document-file-input')!;
		Object.defineProperty(input, 'files', { value: [new File(['x'], 'ausweis.jpg')] });
		input.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(status.textContent!.trim()).toBe(text('tenant-document-file-duplicate'));
		expect(status.textContent).toContain('«ausweis.jpg»');
	});

	// #677 (code review C-6): the uploads refreshed after saving hold the new document; its own file is no earlier one
	it('sagt nach dem Hochladen keinen Hinweis zum gerade hochgeladenen Dokument an', async () => {
		const props = open([], null, []);
		const input = byTestId<HTMLInputElement>('tenant-document-file-input')!;
		Object.defineProperty(input, 'files', {
			value: [new File(['x'], 'ausweis.jpg')],
			configurable: true
		});
		input.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		const status = byTestId('tenant-document-file-duplicate-status')!;
		const said: string[] = [];
		new MutationObserver(() => said.push(status.textContent!.trim())).observe(status, {
			childList: true,
			characterData: true,
			subtree: true
		});
		const after = actions.get('?/upload')!({ formData: new FormData() }) as (
			input: unknown
		) => Promise<void>;
		const update = async () => {
			props.data.documents = [upload];
			flushSync();
		};
		await after({ update, result: { type: 'success', data: { uploaded: 'Ausweis' } } });
		flushSync();
		expect(said.filter(Boolean)).toEqual([]);
		expect(status.textContent!.trim()).toBe('');
	});

	it('sendet eine Datei bis 10 MB', () => {
		open([], null, []);
		const formData = new FormData();
		formData.set('file', new File([new Uint8Array(10 * 1024 * 1024)], 'scan.pdf'));
		const cancel = vi.fn();
		actions.get('?/upload')!({ formData, cancel } as never);
		expect(cancel).not.toHaveBeenCalled();
	});

	it('bietet jede Datei mit einem Knopf zum Herunterladen an, der das Dokument nennt', () => {
		open([], null, [document_, upload]);
		const [letter, file] = allByTestId('document-pdf-link');
		expect(letter.textContent!.trim()).toBe('PDF herunterladen');
		expect(letter.getAttribute('aria-label')).toBe('PDF herunterladen: Zahlungserinnerung · NK-2024-001');
		expect(file.textContent!.trim()).toBe('Datei herunterladen');
		expect(file.getAttribute('aria-label')).toBe('Datei herunterladen: Ausweiskopie');
		// #1093: answered by the server (the file as an attachment, or the error page of a refusal), not saved as it is
		expect([letter, file].every((link) => link.hasAttribute('data-sveltekit-reload'))).toBe(true);
		expect([letter, file].some((link) => link.hasAttribute('download'))).toBe(false);
	});

	it('sagt bei einem Mieter mit Mietverträgen, dass hochgeladene Dokumente einzeln gelöscht werden', () => {
		open([history('c1', 'Wohnung 1.01', '2015-01-01', '2019-12-31', 'ended')], null, [upload]);
		click('tenant-delete-button');
		expect(document.querySelector('[role=dialog]')!.textContent).toContain(
			'Auch die Dokumente, die Sie zu diesem Mieter hochgeladen haben, bleiben bis dahin gespeichert. Löschen Sie sie einzeln unter «Dokumente» auf dieser Seite, sobald Sie sie nicht mehr brauchen.'
		);
	});

	it('zeigt einen zu langen Titel am Feld «Titel» und setzt den Fokus dorthin', async () => {
		open([], { title: 'T', titleError: 'Der Titel ist länger als 255 Zeichen. Kürzen Sie ihn.' }, []);
		const title = byTestId<HTMLInputElement>('tenant-document-title-input')!;
		expect(title.getAttribute('aria-invalid')).toBe('true');
		expect(byTestId<HTMLInputElement>('tenant-document-file-input')!.getAttribute('aria-invalid')).toBeNull();
		const after = actions.get('?/upload')!({ formData: new FormData() }) as (input: unknown) => Promise<void>;
		await after({ update: async () => {}, result: { type: 'failure', status: 400, data: {} } });
		await vi.waitFor(() => expect(document.activeElement).toBe(title));
	});

	// #178: once the last Mietvertrag ended, the documents from before name themselves and what to keep
	it('nennt bei einem ehemaligen Mieter die Dokumente von vor dem Vertragsende und was zu behalten ist', () => {
		open([], null, [upload], false, { endDate: '2026-03-31', documents: [upload] });

		expect(text('tenant-former-documents')).toContain('Hochgeladene Dokumente prüfen');
		expect(text('tenant-former-documents')).toContain(
			'Der letzte Mietvertrag von Lea Frei endete am 31.03.2026. Vor diesem Tag haben Sie hochgeladen: Ausweiskopie.'
		);
		expect(text('tenant-former-documents')).toContain(
			'Behalten Sie Übergabeprotokolle, bis das Mietzinsdepot freigegeben ist.'
		);
	});

	// #459 (#331, persona Helga P-1 to P-3): the landlord who keeps a document marks the documents as checked; the
	// notice then says when, without the button; documents from the end day on are not named, and the notice says so
	it('bietet an, die Dokumente als geprüft zu markieren, und nennt Dokumente ab dem Vertragsende nicht', () => {
		open([], null, [upload], false, { endDate: '2026-03-31', documents: [upload], contractId: 'c1', checkedOn: null });

		expect(text('tenant-former-documents')).toContain(
			'Dokumente, die Sie am Tag des Vertragsendes oder danach hochgeladen haben, etwa das Übergabeprotokoll vom Auszug, nennt Dwello hier nicht.'
		);
		expect(text('tenant-former-documents-check')).toBe('Als geprüft markieren');
		// persona Helga #459 A P-1: what the button does
		expect(text('tenant-former-documents-check-help')).toBe(
			'Haben Sie gelöscht, was Sie nicht mehr brauchen, markieren Sie die Dokumente als geprüft. Dwello löscht dabei nichts; die Aufgabe in der Übersicht entfällt.'
		);
		expect(byTestId('tenant-former-documents-check')!.getAttribute('aria-describedby')).toBe(
			byTestId('tenant-former-documents-check-help')!.id
		);
		expect(byTestId('tenant-former-documents-checked')).toBeNull();
		const form = byTestId('tenant-former-documents-check')!.closest('form')!;
		expect(form.getAttribute('action')).toBe('?/checkDocuments');
		expect((form.elements.namedItem('contractId') as HTMLInputElement).value).toBe('c1');
	});

	// code review #459 C-1: the button the focus was on goes away
	it('setzt den Fokus nach der Prüfung auf den Hinweis', async () => {
		open([], null, [upload], false, { endDate: '2026-03-31', documents: [upload], contractId: 'c1', checkedOn: null });

		const after = actions.get('?/checkDocuments')!({ formData: new FormData() }) as (input: unknown) => Promise<void>;
		await after({ update: async () => {}, result: { type: 'success' } });

		await vi.waitFor(() => expect(document.activeElement).toBe(byTestId('tenant-former-documents')));
	});

	it('sagt, wenn die Prüfung nicht gespeichert wurde', () => {
		open([], { checkError: 'nicht gespeichert' }, [upload], false, { endDate: '2026-03-31', documents: [upload], contractId: 'c1', checkedOn: null });

		expect(text('tenant-former-documents-check-error')).toBe('nicht gespeichert');
	});

	it('nennt den Tag der Prüfung und bietet sie nicht mehr an', () => {
		open([], null, [upload], false, { endDate: '2026-03-31', documents: [upload], contractId: 'c1', checkedOn: '2026-10-20' });

		expect(text('tenant-former-documents-checked')).toBe('Geprüft am 20.10.2026');
		expect(byTestId('tenant-former-documents-check')).toBeNull();
		// Fachreview #459 V-5: a checked notice no longer reads as an open task
		expect(byTestId('tenant-former-documents')?.getAttribute('data-tone')).toBe('info');
	});

	it('zeigt den Hinweis nicht, solange es keine solchen Dokumente gibt', () => {
		open([], null, [upload]);

		expect(byTestId('tenant-documents')).not.toBeNull();
		expect(byTestId('tenant-former-documents')).toBeNull();
	});
});

// #736: the tenant's own page needs no way to the tenant, but one to «Dokumente», where the letter is marked sent
describe('E-Mail an den Mieter, die nicht zugestellt wurde', () => {
	it('nennt die Adresse und führt zu den Dokumenten', () => {
		open([], null, [
			{
				...document_,
				channel: 'email',
				deliveryError: 'MAIL_DELIVERY_FAILED',
				deliveryErrorCode: 'MAIL_DELIVERY_FAILED',
				recipient: 'anna@example.com'
			}
		]);

		expect(byTestId('document-row')!.textContent).toContain('E-Mail an anna@example.com');
		expect(byTestId<HTMLAnchorElement>('delivery-documents-link')!.getAttribute('href')).toBe(
			'/documents'
		);
		expect(byTestId('delivery-tenant-link')).toBeNull();
	});
});
