import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$app/navigation', () => ({ goto: vi.fn(), beforeNavigate: vi.fn() }));
vi.mock('$app/stores', () => ({
	page: {
		subscribe: (run: (value: unknown) => void) => (
			run({ url: new URL('http://localhost/contracts/c1/edit') }),
			() => {}
		)
	}
}));

import { beforeNavigate, goto } from '$app/navigation';
import { flushSync } from 'svelte';
import { get } from 'svelte/store';
import EditPage from '../routes/contracts/[id]/edit/+page.svelte';
import { toasts } from '$lib/stores';
import { leaveGuard } from '$lib/wizard-draft';
import { byTestId, click, fakeBff, fireEvent, settle, show, submit } from './helpers/dom';
import refused from '../../tests/contracts/contract-end-refused.json';
import billedRefused from '../../tests/contracts/contract-billed-until-refused.json';
import billedByStatement from '../../tests/contracts/contract-billed-until-billed.json';
import billedFromStart from '../../tests/contracts/contract-billed-until-billed-start.json';
import tenantRefused from '../../tests/contracts/contract-tenant-refused.json';
import advanceRefused from '../../tests/contracts/contract-advance-refused.json';
import checkStart from '../../tests/contracts/contract-check-start.json';
import overlap from '../../tests/contracts/contract-overlap.json';
import listed from '../../tests/contracts/contracts.json';

const contract = (endDate: string | null = null, terminated = false) => ({
	id: 'c1',
	tenantId: 't1',
	apartmentId: 'a1',
	startDate: '2024-04-01',
	endDate,
	terminated,
	baseRent: '950.00',
	additionalRent: null,
	monthlyAdvancePayment: '150.00',
	advancePayments: [{ validFrom: '2024-04-01', amount: '150.00' }],
	proposedAdvanceFrom: '2026-11-01', // «Gültig ab» the backend proposes (#815)
	status: 'active' as 'active' | 'ended' | 'future' // as the backend decides it (#784, #815)
});
const data = (
	endDate: string | null = null,
	terminated = false,
	status?: 'active' | 'ended' | 'future'
) => ({
	contract: { ...contract(endDate, terminated), ...(status && { status }) },
	tenant: 'Anna Keller',
	apartment: 'Wohnung 2.01 · Ahornhof',
	categories: [] // the boxes of the agreed Nebenkosten (#91)
});

let calls: ReturnType<typeof fakeBff>;

beforeEach(() => {
	vi.mocked(goto).mockClear();
	toasts.set([]);
	calls = fakeBff(({ method }) =>
		method === 'PUT'
			? [200, {}]
			: [200, { contracts: [{ id: 'c1', startDate: '2024-04-01', endDate: null }] }]
	);
});

async function open(endDate: string | null = null, terminated = false) {
	show(EditPage, { data: data(endDate, terminated) } as never);
	await settle();
}

const type = (testid: string, value: string) =>
	fireEvent(byTestId<HTMLInputElement>(testid)!, 'input', value);
const save = async () => {
	submit('submit-button');
	await settle();
};
const puts = () => calls.filter((c) => c.method === 'PUT');

describe('Mietvertrag bearbeiten', () => {
	it('erklärt die Beträge wie der Assistent', async () => {
		await open();
		const help = document.getElementById('baseRent-help')!.textContent!;
		expect(help).toContain('Monatliche Grundmiete ohne Nebenkosten.');
		expect(document.querySelector('label[for="advancePayment"]')!.textContent).toContain('Akonto');
		expect(document.querySelector('label[for="additionalRent"]')!.textContent).toContain(
			'Zusatzmiete'
		);
		expect(byTestId('contract-monthly-total')!.textContent).toContain('1’100.00');
	});

	it('wiederholt den Vertragsbeginn in Worten und fragt bei unverändertem Beginn nicht nach', async () => {
		await open();
		expect(byTestId('start-date-input-words')!.textContent).toContain('Montag, 1. April 2024');
		expect(byTestId('start-date-notice')!.textContent!.trim()).toBe('');
	});

	// review i815b3 C-2: the past, the backend says (#815); only a start moved before the saved one is questioned
	it('fragt bei einem früheren Vertragsbeginn nach, den das Backend vergangen nennt', async () => {
		calls = fakeBff(({ path }) =>
			path.startsWith('/contracts/check-start?') ? [200, checkStart] : [200, { contracts: [] }]
		);
		await open();
		type('start-date-input', '01.05.2024');
		await settle();
		expect(byTestId('start-date-notice')!.textContent!.trim()).toBe('');
		type('start-date-input', '01.01.2024');
		await settle();
		expect(byTestId('start-date-notice')!.textContent).toContain('1. Januar 2024');
	});

	it('nimmt Beträge in Schweizer Schreibweise an und nennt den Mieter beim Speichern', async () => {
		await open();
		type('contract-base-rent-input', "1'450");
		await save();

		expect(puts()).toEqual([
			expect.objectContaining({
				path: '/contracts/c1',
				body: expect.objectContaining({ baseRent: '1450' })
			})
		]);
		// fach review 464-2 V-2: an unchanged Akonto is not sent again
		expect(puts()[0].body).not.toHaveProperty('monthlyAdvancePayment');
		expect(get(toasts).map((t) => t.message)).toEqual(['Mietvertrag von Anna Keller gespeichert']);
		expect(goto).toHaveBeenCalledWith('/contracts/c1');
	});

	// #464: ein neues Akonto gilt ab «Gültig ab»; vorgeschlagen ist der Tag, den das Backend nennt (#815)
	it('speichert ein neues Akonto mit seinem «Gültig ab»', async () => {
		await open();
		expect(document.querySelector('label[for="advancePaymentFrom"]')!.textContent).toContain('Gültig ab');
		// fach review 464-2 V-4: how to correct an amount entered by mistake
		expect(byTestId('contract-advance-from-input-help')!.textContent).toContain('tragen Sie seinen Tag aus «Akonto nach Zeitraum» ein');
		expect(byTestId<HTMLInputElement>('contract-advance-from-input')!.value).toBe('01.11.2026');
		type('contract-advance-payment-input', '200');
		type('contract-advance-from-input', '01.07.2025');
		await save();
		expect(puts()[0].body).toMatchObject({ monthlyAdvancePayment: '200', advancePaymentFrom: '2025-07-01' });
	});

	// fach review 464-2 V-5: before the start a change corrects the entry; the rules of an increase do not apply
	it('nennt bei einem künftigen Mietvertrag keine Regel einer Erhöhung des Akontos', async () => {
		const future = { ...contract(), startDate: '2099-01-01', status: 'future' };
		show(EditPage, { data: { ...data(), contract: future } } as never);
		await settle();
		const help = byTestId('contract-advance-payment-input-help')!.textContent!;
		expect(help).toContain('Fehlende Zahlungen regeln Sie ausserhalb von Dwello.');
		expect(help).not.toContain('Formular');
	});

	// #464 (fach review F-3): ein neues Akonto ändert keine erstellte Abrechnung still; die Meldung sagt, was zu tun ist
	it('sagt, warum ein Akonto in einer abgerechneten Zeit nicht gespeichert wird', async () => {
		calls = fakeBff(({ method }) =>
			method === 'PUT' ? [400, advanceRefused] : [200, { contracts: [] }]
		);
		await open();
		type('contract-advance-payment-input', '200');
		type('contract-advance-from-input', '01.07.2024');
		await save();
		expect(byTestId('form-error')!.textContent).toContain(
			'Das Akonto ab 01.07.2024 ändert den Entwurf der Nebenkostenabrechnung NK-2024-0001. Gilt das neue Akonto schon ab 01.07.2024, löschen Sie zuerst diesen Entwurf. Gilt es erst später, wählen Sie ein «Gültig ab» ab 01.01.2025.'
		);
	});

	// persona Helga 464-2 P-1, P-3: the form names the amounts already entered; the example is a first of a month
	it('nennt im Formular die eingetragenen Akonto-Beträge und einen Ersten als Beispiel', async () => {
		show(EditPage, {
			data: {
				...data(),
				contract: {
					...contract(),
					advancePayments: [
						{ validFrom: '2024-04-01', amount: '150.00' },
						{ validFrom: '2099-01-01', amount: '220.00' }
					]
				}
			}
		} as never);
		await settle();
		const rows = [...document.querySelectorAll('[data-testid="contract-advance-period"]')].map((row) =>
			row.textContent!.replace(/\s+/g, ' ').trim()
		);
		expect(rows).toEqual(['CHF 150.00 vom 01.04.2024 bis 31.12.2098', 'CHF 220.00 ab 01.01.2099']);
		expect(byTestId('contract-advance-delete')).toBeNull();
		const help = byTestId('contract-advance-from-input-help')!.textContent!;
		expect(help).toMatch(/01\.01\.\d{4}/);
		expect(help).not.toContain('31.12.');
	});

	// #464 (#90, fach review 464): the agreed Akonto is billed; an increase needs the official form, by contract kind
	it.each([
		['unbefristet', null, 'frühestens auf den nächsten Kündigungstermin', 'erst nach dem Vertragsende'],
		['befristet', '2099-03-31', 'erst nach dem Vertragsende möglich', 'Kündigungstermin']
	])('erklärt beim %s Mietvertrag, wie ein neues Akonto gilt', async (_kind, endDate, rule, otherRule) => {
		await open(endDate);
		const help = byTestId('contract-advance-payment-input-help')!.textContent!;
		expect(help).toContain('Fehlende Zahlungen regeln Sie ausserhalb von Dwello.');
		expect(help).toContain('amtlichen Formular');
		expect(help).toContain(rule);
		expect(help).not.toContain(otherRule);
	});

	// #133: bis zu diesem Tag ausserhalb von Dwello abgerechnet; Hilfe am Feld (fach review V-5)
	it('erklärt «Abgerechnet bis» und speichert es', async () => {
		await open();
		expect(document.querySelector('label[for="billedUntil"]')!.textContent).toContain(
			'Abgerechnet bis'
		);
		expect(byTestId('billed-until-input-help')!.textContent).toContain(
			'Dwello rechnet erst ab dem Tag danach ab'
		);
		// #480: a contract ending by then is passed over too
		expect(byTestId('billed-until-input-help')!.textContent).toContain(
			'Für Abrechnungsperioden, die bis dahin enden oder in denen der Mietvertrag bis dahin endet, erstellt Dwello keine Abrechnung.'
		);
		type('billed-until-input', '31.12.2025');
		await save();
		expect(puts()[0].body).toMatchObject({ billedUntil: '2025-12-31' });
	});

	// fach review V-10: «Abgerechnet bis» covers the draft's whole period: Dwello creates no statement for it again
	// #815: whether «Abgerechnet bis» covers it, the backend says in the refusal
	const coveredRefusal = { ...refused, statements: [{ ...refused.statements[0], covered: true }] };
	it('löscht einen Entwurf, den «Abgerechnet bis» ganz abdeckt, und sagt, dass keiner neu entsteht', async () => {
		calls = fakeBff(({ method, body }) => {
			if (method === 'PUT')
				return (body as { deleteDraft?: string }).deleteDraft ? [200, {}] : [409, coveredRefusal];
			return [200, { contracts: [] }];
		});
		await open();
		type('billed-until-input', '31.12.2025');
		await save();
		const covered =
			'Für diesen Mietvertrag erstellt Dwello in dieser Abrechnungsperiode keine Abrechnung.';
		expect(byTestId('form-error')!.textContent).toContain(
			'Der Entwurf für Anna Keller, 2025 rechnet Tage ab, die Sie jetzt als ausserhalb von Dwello abgerechnet eintragen.'
		);
		const described = byTestId('delete-draft-and-save')!.getAttribute('aria-describedby')!;
		// #664 (Fachreview 664-1 V-3): the draft by tenant and period, as in every refusal of it
		expect(document.getElementById(described)!.textContent).toContain(
			`Der Entwurf für Anna Keller, 2025 wird gelöscht. ${covered}`
		);
		expect(document.body.textContent).not.toContain('neu erstellen');
		click('delete-draft-and-save');
		await settle();
		expect(goto).toHaveBeenCalledWith('/contracts/c1');
	});

	it('sagt nicht, dass kein Entwurf neu entsteht, wenn das Backend ihn nicht abgedeckt nennt', async () => {
		calls = fakeBff(({ method }) => (method === 'PUT' ? [409, refused] : [200, { contracts: [] }]));
		await open();
		type('billed-until-input', '31.12.2025');
		await save();
		const described = byTestId('delete-draft-and-save')!.getAttribute('aria-describedby')!;
		expect(document.getElementById(described)!.textContent).not.toContain(
			'Für diesen Mietvertrag erstellt Dwello in dieser Abrechnungsperiode keine Abrechnung.'
		);
	});

	// #453 (#337): a statement exists only after its period ended; a day before the Vertragsbeginn has no effect
	it.each([
		['31.12.2099', 'Abgerechnet bis kann nicht in der Zukunft liegen. Tragen Sie den letzten Tag der letzten Abrechnung ein, die ausserhalb von Dwello erstellt wurde.'],
		['31.03.2024', 'Abgerechnet bis liegt vor dem Vertragsbeginn 01.04.2024. Lassen Sie das Feld leer, wenn für diesen Mietvertrag noch nichts ausserhalb von Dwello abgerechnet ist.']
	])('lehnt «Abgerechnet bis» %s am Feld ab', async (date, error) => {
		await open();
		type('billed-until-input', date);
		await save();
		expect(puts()).toEqual([]);
		expect(document.body.textContent).toContain(error);
	});

	// a refusal of the backend (its clock may differ from the browser's) in the UI language
	it('nennt die Ablehnung von «Abgerechnet bis» durch das Backend in Worten', async () => {
		calls = fakeBff(({ method }) => (method === 'PUT' ? [400, billedRefused] : [200, { contracts: [] }]));
		await open();
		type('billed-until-input', '01.04.2024');
		await save();
		expect(byTestId('form-error')!.textContent).toContain(
			'Abgerechnet bis liegt vor dem Vertragsbeginn 01.01.2024.'
		);
	});

	// code review 453-1 C-2: an answer without a code is never shown in the backend's English
	it('zeigt eine Ablehnung ohne Code nicht auf Englisch', async () => {
		calls = fakeBff(({ method }) => (method === 'PUT' ? [400, tenantRefused] : [200, { contracts: [] }]));
		await open();
		await save();
		expect(byTestId('form-error')!.textContent).toContain('Beim Speichern ist ein Fehler aufgetreten.');
		expect(byTestId('form-error')!.textContent).not.toContain('Tenant');
	});

	// #499: a sent or paid Dwello statement bills those days; the refusal is at the field and offers no correction
	it('lehnt «Abgerechnet bis» über eine versendete Abrechnung am Feld ab, ohne zum Berichtigen zu raten', async () => {
		calls = fakeBff(({ method }) => (method === 'PUT' ? [400, billedByStatement] : [200, { contracts: [] }]));
		await open();
		type('billed-until-input', '30.06.2025');
		await save();
		const field = byTestId('billed-until-input')!;
		expect(field.getAttribute('aria-invalid')).toBe('true');
		expect(document.body.textContent).toContain(
			'Für 2025 gibt es schon die Abrechnung NK-2025-0003 in Dwello. «Abgerechnet bis» kann nur Tage ohne Dwello-Abrechnung decken. Tragen Sie höchstens den Tag vor dem Beginn dieser Abrechnung ein: 31.12.2024.'
		);
		expect(document.body.textContent).not.toContain('berichtigen');
	});

	// #499, fach review 499-1 V-2: the Vertragsbeginn lies in the statement's period, no day before it is left
	it('rät bei einer Abrechnung ab dem Vertragsbeginn, das Feld leer zu lassen', async () => {
		calls = fakeBff(({ method }) => (method === 'PUT' ? [400, billedFromStart] : [200, { contracts: [] }]));
		await open();
		type('billed-until-input', '30.06.2024');
		await save();
		expect(document.body.textContent).toContain(
			'Für 2024 gibt es schon die Abrechnung NK-2024-0001 in Dwello. «Abgerechnet bis» kann nur Tage ohne Dwello-Abrechnung decken. Dwello rechnet diesen Mietvertrag ab Vertragsbeginn ab: Lassen Sie das Feld leer.'
		);
	});

	// fach review 499-1 V-6c: a period that is no calendar year by its two days
	it('nennt eine Abrechnungsperiode über den Jahreswechsel mit ihren Daten', async () => {
		const july = { ...billedByStatement, params: { ...billedByStatement.params, start: '2024-07-01', end: '2025-06-30' } };
		calls = fakeBff(({ method }) => (method === 'PUT' ? [400, july] : [200, { contracts: [] }]));
		await open();
		type('billed-until-input', '30.09.2024');
		await save();
		expect(document.body.textContent).toContain('Für 01.07.2024 – 30.06.2025 gibt es schon die Abrechnung NK-2025-0003 in Dwello.');
	});

	// code review C-2: a mistyped date must not clear the stored «Abgerechnet bis»
	it('speichert ein falsch getipptes «Abgerechnet bis» nicht als kein Datum', async () => {
		show(EditPage, {
			data: { ...data(), contract: { ...contract(), billedUntil: '2024-12-31' } }
		} as never);
		await settle();
		type('billed-until-input', '31.06.2024');
		await save();
		expect(puts()).toEqual([]);
		expect(document.body.textContent).toContain('Dieses Datum gibt es nicht.');
	});

	it('speichert ohne Nettomiete nicht und nennt den Fehler beim Feld', async () => {
		await open();
		type('contract-base-rent-input', '');
		await save();

		expect(puts()).toEqual([]);
		expect(byTestId('form-error')!.textContent).toContain('Nettomiete ist erforderlich.');
		expect(document.activeElement).toBe(byTestId('contract-base-rent-input'));
	});

	it('weist auf einen laufenden Mietvertrag hin', async () => {
		await open();
		expect(document.body.textContent).toContain('Laufender Mietvertrag');
	});

	// #66: a rent increase follows Art. 269d OR; a befristeter Mietvertrag has no Kündigungstermin before its end (#76)
	const onTermination = 'frühestens auf den nächsten Kündigungstermin';
	const afterEnd = 'erst nach dem Vertragsende möglich';
	// #815: whether the contract runs, the backend says; the form does not compare dates
	it('nennt die Regeln eines laufenden Mietvertrags nur, wenn das Backend ihn laufend nennt', async () => {
		show(EditPage, { data: data(null, false, 'ended') } as never);
		await settle();
		expect(byTestId('contract-running-hint')).toBeNull();
	});

	// #388: the befristet hint names the form rule too
	const afterEndWithForm = `${afterEnd}, ausser der Mietvertrag sieht sie vor. Teilen Sie eine Erhöhung begründet und mit dem amtlichen Formular mit, sonst ist sie nichtig.`;
	it.each([
		['unbefristet', null, false, onTermination, afterEnd],
		['gekündigt', '2099-03-31', true, onTermination, afterEnd],
		['befristet', '2099-03-31', false, afterEndWithForm, 'Kündigungstermin']
	])(
		'nennt bei einem laufenden %s Mietvertrag die Regel einer Mietzinserhöhung',
		async (_kind, endDate, terminated, rule, otherRule) => {
			await open(endDate, terminated);
			const hint = byTestId('contract-running-hint')!.textContent;
			expect(hint).toContain(rule);
			expect(hint).not.toContain(otherRule);
			// personas Weber and Helga 66 P-1: what Dwello does, and when to enter an increase; #464 (F-14): a new
			// Akonto no longer applies to the time not yet billed
			expect(hint).toContain('Ein neues Akonto gilt ab dem Tag, den Sie dazu eintragen. Andere Änderungen übernimmt Dwello sofort');
			expect(hint).not.toContain('Dwello übernimmt Änderungen sofort');
			expect(hint).toContain('Tragen Sie eine Mietzinserhöhung erst ein, wenn sie gilt.');
		}
	);

	// B-15 (#152): eine Änderung ging still verloren; ein Mieterwechsel oder Umzug ist ein neuer Mietvertrag
	it('nennt Mieter und Wohnung, ohne sie zur Auswahl anzubieten', async () => {
		await open();
		expect(byTestId('contract-form-tenant')!.textContent).toBe('Anna Keller');
		expect(byTestId('contract-form-apartment')!.textContent).toBe('Wohnung 2.01 · Ahornhof');
		expect(byTestId('contract-tenant-select')).toBeNull();
		expect(byTestId('apartment-select')).toBeNull();
		// Personas S-1, H15-1: die Einleitung bietet nicht an, was das Formular nicht kann
		expect(document.body.textContent).toContain(
			'Ändern Sie Vertragsdauer oder Miete dieses Mietvertrags.'
		);
	});

	// Persona H15-2: die Hilfe nennt den Ort, an dem es weitergeht
	it('führt bei einem unbefristeten Mietvertrag zu «Enddatum erfassen» auf der Seite des Mietvertrags', async () => {
		await open();
		const help = byTestId('contract-parties-help')!.textContent!;
		expect(help).toContain('Mieter und Wohnung lassen sich nicht ändern.');
		expect(help).toContain('mit «Enddatum erfassen»');
		// #1627: the change of tenant and the wrong choice show (persona Helga on #1627, P-1: the first paragraph alone
		// sends a wrong choice to «Enddatum erfassen»); the two rare cases stand behind «Mehr dazu», closed at first
		const more = byTestId('contract-parties-more') as HTMLDetailsElement;
		expect(more.open).toBe(false);
		expect(byTestId('contract-parties-first')!.textContent).toContain('mit «Enddatum erfassen»');
		expect(byTestId('contract-parties-mistake')!.textContent).toContain('Haben Sie den falschen Mieter');
		expect(more.textContent).not.toContain('Haben Sie den falschen Mieter');
		expect(more.textContent).toContain('Stirbt der Mieter');
		// Fachreview V-1, V-6: ein Erfassungsfehler ist kein Mieterwechsel; auch ein begonnener wird gelöscht (#116)
		expect(help).toContain(
			'Haben Sie den falschen Mieter oder die falsche Wohnung gewählt, löschen Sie den Mietvertrag auf seiner Seite und erfassen Sie ihn neu. Gibt es dazu schon den Entwurf einer Nebenkostenabrechnung, löschen Sie zuerst den Entwurf.'
		);
		// Persona Sven N-2: der Link nennt den Mietvertrag wie die anderen Links zur selben Seite
		expect(byTestId('contract-parties-link')!.textContent).toBe(
			'Zur Seite des Mietvertrags von Anna Keller'
		);
		expect(byTestId('contract-parties-link')!.getAttribute('href')).toBe('/contracts/c1');
		// Code-Review m-6: zuerst «Enddatum erfassen», dann der neue Mietvertrag (dazu #156)
		expect(byTestId('contract-parties-new')).toBeNull();
	});

	// F-23 (#155): beim Tod des Mieters geht der Mietvertrag auf die Erben über; ein Eintritt eines Dritten
	// (Art. 263 OR, Art. 121 ZGB) ist Vertragsende und neuer Mietvertrag
	it.each([null, '2099-03-31'])(
		'erklärt, wie Tod, Übertragung und Zuweisung durch ein Gericht erfasst werden (Vertragsende %s)',
		async (endDate) => {
			await open(endDate);
			const help = byTestId('contract-parties-help')!.textContent!;
			expect(help).toContain('Stirbt der Mieter, endet der Mietvertrag nicht von selbst');
			expect(help).toContain(
				// #1267: or by an Aufhebungsvereinbarung with the heirs
				'erfassen Sie eines erst, wenn die Erben oder Sie gekündigt haben oder wenn Sie mit den Erben eine Aufhebungsvereinbarung getroffen haben'
			);
			expect(help).toContain(
				// Persona Weber P-1: der Abschnitt heisst im Mieterformular «Korrespondenzadresse» (#68)
				'unter «Korrespondenzadresse» die Adresse ein, an die die Post für die Erben geht, bei Post per E-Mail auch unter «E-Mail»'
			);
			// Fachreview W10 M-2, M-4: Vertragsende ohne Kündigungsfrist, gleiche Bedingungen, schriftliche Zustimmung
			expect(help).toContain('mit Ihrer schriftlichen Zustimmung');
			expect(help).toContain('bei der Scheidung die Wohnung der Familie'); // Persona Weber P-3
			expect(help).toContain('am Tag vor dem Wechsel, ohne Kündigungsfrist');
			// #1267 (Fachreview 1266-1 V-1, M-1): the end is an Aufhebungsvereinbarung, consent or judgment suffices
			expect(help).toContain('Wählen Sie für das Vertragsende «Aufhebungsvereinbarung».');
			expect(help).toContain('Es genügen Ihre Zustimmung oder das Urteil.');
		}
	);

	// Fachreview V-2: mit Vertragsende gibt es kein «Enddatum erfassen» mehr
	it('nennt bei einem Mietvertrag mit Vertragsende den frühesten Tag des neuen Mietvertrags', async () => {
		await open('2099-03-31');
		const help = byTestId('contract-parties-help')!.textContent!;
		// Personas N-1, H15-8; Fachreview V-7, V-8: frühestens, mit Datum, und nicht für eine andere Wohnung
		expect(help).toContain(
			'Bei einem Mieterwechsel erfassen Sie einen neuen Mietvertrag, frühestens ab 01.04.2099.'
		);
		expect(help).toContain(
			'Bei einem Wechsel der Wohnung erfassen Sie einen neuen Mietvertrag für die andere Wohnung.'
		);
		expect(help).toContain('ändern Sie zuerst unten unter «Vertragsdauer» das Vertragsende.');
		expect(help).not.toContain('«Enddatum erfassen»');
		// Persona H15-7: der neue Mietvertrag ist einen Klick entfernt; B-16 (#156): mit Mieter und frühestem Beginn,
		// den der Link nennt, damit ihn niemand für den Nachmieter nimmt (Fachreview W10 V-1)
		expect(byTestId('contract-parties-new')!.textContent).toBe(
			'Neuen Mietvertrag für Anna Keller erfassen'
		);
		expect(byTestId('contract-parties-new')!.getAttribute('href')).toBe(
			'/contracts/new?tenant=t1&start=2099-04-01&from=c1' // and its agreed Nebenkosten (#368)
		);
	});

	// #368 (#407 point 3, Fachreview 368-B V-6): «Vereinbart ab» behind a toggle, open when a day is saved; unticking a
	// category or closing the toggle drops the days, so the form shows what Dwello bills
	it('zeigt «Vereinbart ab» der angekreuzten Nebenkosten und speichert es', async () => {
		const categories = [
			{ id: 'k1', name: 'Heizung' },
			{ id: 'k2', name: 'Lift' }
		];
		const saved = { ...contract(), agreedCategoryIds: ['k1', 'k2'], agreedFrom: { k2: '2025-10-01' } };
		show(EditPage, { data: { ...data(), contract: saved, categories } } as never);
		await settle();

		expect(byTestId('contract-agreed-from-toggle')!.getAttribute('aria-expanded')).toBe('true');
		expect(byTestId<HTMLInputElement>('contract-category-from-k2')!.value).toBe('01.10.2025');
		expect(byTestId('contract-agreed-from-help')!.textContent!.trim()).toBe(
			'Leer lassen, wenn die Nebenkosten seit Beginn des Mietvertrags vereinbart sind. Haben Sie sie mit dem amtlichen Formular neu eingeführt, tragen Sie den Tag ein, ab dem sie gelten.'
		);
		// Weber 368-B P-1: a changed agreement reaches a draft only with «Neu berechnen»
		expect(document.getElementById('agreed-costs-help')!.textContent).toContain(
			'Bestehende Abrechnungen ändern sich dadurch nicht: Berechnen Sie danach die Entwürfe dieses Mietvertrags mit «Neu berechnen» auf ihrer Seite neu.'
		);
		type('contract-category-from-k1', '01.11.2025');
		await save();
		expect(puts().at(-1)!.body).toMatchObject({ agreedFrom: { k1: '2025-11-01', k2: '2025-10-01' } });

		byTestId<HTMLInputElement>('contract-category-k2')!.click();
		await settle();
		expect(byTestId('contract-category-from-k2')).toBeNull();
		click('contract-agreed-from-toggle');
		await settle();
		expect(byTestId('contract-category-from-k1')).toBeNull();
		await save();
		expect(puts().at(-1)!.body).toMatchObject({ agreedFrom: {} });
	});

	it('kehrt beim Abbrechen zum Mietvertrag zurück', async () => {
		await open();
		expect(byTestId('form-cancel')!.getAttribute('href')).toBe('/contracts/c1');
	});

	// #143, #151: ohne die Mietverträge der Wohnung ist eine Überschneidung nicht geprüft; ein Knopf pro Seite
	it('sagt, dass die Mietverträge der Wohnung nicht geladen werden konnten', async () => {
		fakeBff(() => [500, {}]);
		await open();
		expect(byTestId('apartment-contracts-unknown')!.textContent).toContain(
			'Dwello prüft beim Speichern, ob die Wohnung frei ist'
		);
		expect(byTestId('apartment-contracts-unknown')!.textContent).toContain(
			'Die anderen Mietverträge dieser Wohnung liessen sich nicht laden. Ihre Eingaben bleiben erhalten.'
		);
		expect(byTestId('start-contracts-unknown')!.textContent).toContain(
			'«Erneut versuchen» steht oben auf der Seite.'
		);
		expect(document.querySelectorAll('[data-testid="contracts-retry"]')).toHaveLength(1);
		// Review M3: the hint is read out when it appears; once only, not again at the start (Sven B-13 Minor 3)
		expect(byTestId('apartment-contracts-unknown')!.closest('[role="status"]')).not.toBeNull();
		expect(byTestId('start-contracts-unknown')!.closest('[role="status"]')).toBeNull();
	});

	// #665 (Sven B-13 1): a keyboard user hears the hint with «Vertragsbeginn»
	it('nennt den Hinweis auf nicht geladene Mietverträge mit dem Vertragsbeginn', async () => {
		fakeBff(() => [500, {}]);
		await open();
		const ids = (byTestId('start-date-input')!.getAttribute('aria-describedby') ?? '').split(' ');
		// the title too: it says what matters most (fach-reviewer b665 V-1)
		expect(ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ')).toContain(
			'Dwello prüft beim Speichern, ob die Wohnung frei ist «Erneut versuchen» steht oben auf der Seite.'
		);
	});

	// #667 (Dr. Weber W-03, W-07): the refusal names the other contract and what to do; the hint is done then
	it('nennt nach der Ablehnung einer Überschneidung den anderen Mietvertrag und nicht mehr den Hinweis', async () => {
		fakeBff(({ method }) => (method === 'PUT' ? [400, overlap] : [500, {}]));
		await open();
		type('start-date-input', '01.06.2024');
		await save();
		expect(byTestId('form-error')!.textContent).toContain(
			'Der Zeitraum überschneidet sich mit dem Mietvertrag von Anna Keller (01.01.2024 – 31.12.2024, befristet). Der Vertragsbeginn muss nach dem 31.12.2024 liegen. Prüfen Sie ihn im unterschriebenen Mietvertrag. Stimmt er, prüfen Sie das Vertragsende des anderen Mietvertrags.'
		);
		expect(byTestId('apartment-contracts-unknown')).toBeNull();
		expect(byTestId('start-contracts-unknown')).toBeNull();
	});

	// fach review b667 V-1, V-5: the refusal links the other contract in a new tab, so the input stays; the box at the
	// period says nothing twice
	it('verlinkt nach der Ablehnung den anderen Mietvertrag in einem neuen Tab und zeigt den Kasten nicht doppelt', async () => {
		// the list as the backend answers it (code review b667 C-7), its contract the one the refusal names
		const other = {
			...listed.contracts[0],
			id: overlap.params.contract,
			startDate: '2024-01-01',
			endDate: '2024-12-31',
			terminated: false,
			status: 'ended'
		};
		fakeBff(({ method }) => (method === 'PUT' ? [400, overlap] : [200, { contracts: [other] }]));
		await open();
		type('start-date-input', '01.06.2024');
		await settle();
		expect(byTestId('overlap-warning')!.textContent).toContain('Mietvertrag von Anna Keller');
		// #1295 (1295-review-1 C-1): the link in the box names tenant and apartment
		expect(byTestId('overlap-warning')!.textContent).toContain(
			'Zum Mietvertrag von Anna Keller für Wohnung 2.01 · Ahornhof'
		);
		await save();
		const link = byTestId<HTMLAnchorElement>('overlap-contract-link')!;
		const text = link.textContent!.replace(/\s+/g, ' ').trim();
		expect([link.getAttribute('href'), link.target, text]).toEqual([
			`/contracts/${overlap.params.contract}`,
			'_blank',
			'Zum Mietvertrag von Anna Keller für Wohnung 2.01 · Ahornhof (öffnet in neuem Tab)' // #1295
		]);
		expect(byTestId('overlap-warning')).toBeNull();
	});

	// code review b667 C-5: a changed period is not checked yet, so the hint comes back with it
	it('zeigt den Hinweis wieder, sobald der Zeitraum nach der Ablehnung geändert ist', async () => {
		fakeBff(({ method }) => (method === 'PUT' ? [400, overlap] : [500, {}]));
		await open();
		type('start-date-input', '01.06.2024');
		await save();
		type('start-date-input', '01.02.2025');
		await settle();
		expect(byTestId('form-error')).toBeNull();
		expect(byTestId('apartment-contracts-unknown')).not.toBeNull();
		expect(byTestId('start-contracts-unknown')).not.toBeNull();
	});

	// #151: «Erneut versuchen» loads the contracts again; the input stays (Helga B-13 H2)
	it('lädt die Mietverträge der Wohnung erneut und behält die Eingabe', async () => {
		let failing = true;
		fakeBff(() =>
			failing
				? [500, {}]
				: [200, { contracts: [{ id: 'c1', startDate: '2024-04-01', endDate: null }] }]
		);
		await open();
		type('contract-base-rent-input', '980');
		expect(byTestId('apartment-contracts-unknown')).not.toBeNull();
		failing = false;
		click('contracts-retry');
		await settle();
		expect(byTestId('apartment-contracts-unknown')).toBeNull();
		expect(byTestId<HTMLInputElement>('contract-base-rent-input')!.value).toBe('980');
	});

	// Sven/Helga #151: the result of «Erneut versuchen» is said, and the focus does not fall to the page
	describe('nach «Erneut versuchen»', () => {
		let failing: boolean;
		beforeEach(() => {
			failing = true;
			fakeBff(() =>
				failing
					? [500, {}]
					: [200, { contracts: [{ id: 'c1', startDate: '2024-04-01', endDate: null }] }]
			);
		});
		const said = () => get(toasts).map((t) => [t.type, t.message]);

		// B-15: the apartment is fixed (#152), so the focus goes to the first field, the Vertragsbeginn
		it('bestätigt das Laden und setzt den Fokus auf den Vertragsbeginn', async () => {
			await open();
			failing = false;
			click('contracts-retry');
			await settle();
			expect(said()).toContainEqual([
				'success',
				'Die anderen Mietverträge dieser Wohnung sind geladen. Der Zeitraum überschneidet sich mit keinem davon.'
			]);
			expect(document.activeElement).toBe(document.getElementById('startDate'));
		});

		// #669 (code review C-3): without a Vertragsbeginn nothing was checked for an overlap
		it('sagt ohne Vertragsbeginn nur, dass die Mietverträge geladen sind', async () => {
			await open();
			type('start-date-input', '');
			failing = false;
			click('contracts-retry');
			await settle();
			expect(said()).toEqual([['success', 'Die Mietverträge der Wohnung sind geladen.']]);
		});

		// #669 (Persona Helga H-2): an overlap is bad news, said as a warning, not with the tick of a success
		it('warnt, wenn sich der Zeitraum mit einem der geladenen Mietverträge überschneidet', async () => {
			const before = {
				...listed.contracts[0],
				id: 'c0',
				startDate: '2023-01-01',
				endDate: '2024-03-31'
			};
			fakeBff(() => (failing ? [500, {}] : [200, { contracts: [before] }]));
			await open();
			type('start-date-input', '01.03.2024');
			failing = false;
			click('contracts-retry');
			await settle();
			expect(said()).toEqual([
				[
					'warning',
					'Die anderen Mietverträge dieser Wohnung sind geladen. Der Zeitraum überschneidet sich mit einem davon. Welcher es ist, steht im Hinweis «Zeitraum überschneidet sich».'
				]
			]);
		});

		// Review b15-merge M-1: the hint and its button stay while loading, so the focus does not fall to the page
		it('behält den Knopf mit dem Fokus, solange geladen wird und wenn es wieder scheitert', async () => {
			await open();
			byTestId<HTMLButtonElement>('contracts-retry')!.focus();
			click('contracts-retry');
			expect(document.activeElement).toBe(byTestId('contracts-retry'));
			await settle();
			expect(document.activeElement).toBe(byTestId('contracts-retry'));
		});

		// review #151 R2-2, former U-19: a late answer of an older attempt neither speaks nor brings the hint back
		it('nimmt nur die letzte Antwort, wenn zweimal versucht wird', async () => {
			await open();
			const answer = globalThis.fetch;
			let late: (() => void) | undefined;
			let calls = 0;
			globalThis.fetch = ((url: string, init?: RequestInit) =>
				++calls === 1
					? new Promise((resolve) => (late = () => resolve(new Response('{}', { status: 500 }))))
					: answer(url, init)) as typeof fetch;
			click('contracts-retry'); // first attempt: answers late, with an error
			failing = false;
			click('contracts-retry'); // second attempt: loads
			await settle();
			expect(byTestId('apartment-contracts-unknown')).toBeNull();
			late!();
			await settle();
			expect(byTestId('apartment-contracts-unknown')).toBeNull();
			expect(said()).toEqual([
				[
					'success',
					'Die anderen Mietverträge dieser Wohnung sind geladen. Der Zeitraum überschneidet sich mit keinem davon.'
				]
			]);
		});

		it('sagt, wenn es wieder nicht geklappt hat', async () => {
			await open();
			click('contracts-retry');
			await settle();
			expect(said()).toContainEqual([
				'error',
				'Die Mietverträge der Wohnung konnten wieder nicht geladen werden. Versuchen Sie es später erneut; Ihre Eingaben bleiben erhalten.'
			]);
		});

		// #669 (Sven P-1): a later attempt replaces the error of the earlier one, so they do not stack
		it('zeigt nach zwei vergeblichen Versuchen nur eine Fehlermeldung', async () => {
			await open();
			click('contracts-retry');
			await settle();
			click('contracts-retry');
			await settle();
			expect(said().filter(([type]) => type === 'error')).toHaveLength(1);
		});
	});

	// wie beim Beenden: ein Tippfehler im Jahr soll den Mietvertrag nicht rückwirkend beenden
	describe('Vertragsende in der Vergangenheit', () => {
		async function endOn(day: string) {
			document.querySelector<HTMLInputElement>('input[value="limited"]')!.click();
			await settle();
			type('end-date-input', day);
			await settle();
		}

		// die Live-Region steht schon vor «Befristet», sonst sagt ein Screenreader das Kästchen nicht an
		it('sagt das Kästchen auch bei einem unbefristeten Mietvertrag an', async () => {
			await open();
			const notice = byTestId('contract-end-past-notice')!;
			expect(notice.getAttribute('aria-live')).toBe('polite');
			await endOn('31.03.2025');
			expect(notice.textContent).toContain('Bestätigen Sie das Vertragsende mit dem Kästchen.');
		});

		it('speichert ohne Bestätigung nicht und sagt am Kästchen, was zu tun ist', async () => {
			await open();
			await endOn('31.03.2025');
			await save();

			expect(puts()).toEqual([]);
			expect(document.body.textContent!.replace(/\s+/g, ' ')).toContain(
				'Bitte bestätigen Sie, dass der Mietvertrag am 31.03.2025 endete, oder korrigieren Sie das Vertragsende.'
			);
			expect(document.activeElement).toBe(byTestId('contract-end-past-confirm'));
		});

		// der Fehler am Kästchen wird vor der Hilfe gelesen
		it('liest den Fehler am Kästchen vor seiner Hilfe', async () => {
			await open();
			await endOn('31.03.2025');
			await save();
			const described = byTestId('contract-end-past-confirm')!.getAttribute('aria-describedby')!;
			expect(described.split(' ')[0]).toBe('pastConfirmed-error');
		});

		it('nimmt die Meldung am Kästchen zurück, wenn das Datum ändert', async () => {
			await open();
			await endOn('31.03.2025');
			await save();
			type('end-date-input', '30.04.2025');
			await settle();
			expect(byTestId('contract-end-past-confirm')).not.toBeNull();
			expect(document.body.textContent).not.toContain('Bitte bestätigen Sie');
		});

		it('speichert ein bestätigtes Vertragsende in der Vergangenheit', async () => {
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();

			// the backend saves an end before today only once it is confirmed (#788)
			expect(puts()[0].body).toMatchObject({ endDate: '2025-03-31', confirmPastEnd: true });
		});

		// beim Ändern des Mietzinses eines beendeten Mietvertrags wird das Ende nicht nochmals bestätigt
		it('fragt bei einem unveränderten Vertragsende nicht nach', async () => {
			await open('2024-12-31');
			expect(byTestId('contract-end-past-confirm')).toBeNull();
			type('contract-base-rent-input', '980');
			await save();

			expect(puts()).toHaveLength(1);
		});

		it('sagt bei einem Entwurf, der schon Mietstage nach dem Tag enthält, was zu tun ist', async () => {
			calls = fakeBff(({ method }) =>
				method === 'PUT' ? [409, refused] : [200, { contracts: [] }]
			);
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();

			expect(byTestId('form-error')!.textContent).toContain(
				'Die Nebenkostenabrechnung NK-2025-0003 (Entwurf) wurde mit den bisherigen Vertragsdaten berechnet. Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen.'
			);
			expect(byTestId('refused-statement-link')!.getAttribute('href')).toBe('/statements/s1');
			// Haiku-Review R1: der Knopf nennt seine Folge auch unter «Bearbeiten»
			const described = byTestId('delete-draft-and-save')!.getAttribute('aria-describedby')!;
			expect(document.getElementById(described)!.textContent).toContain('wird gelöscht');
		});

		// fach review V-15: new contract dates that leave the period out are not «Abgerechnet bis»
		it('nennt bei einem Vertragsende vor der Periode des Entwurfs nicht «Abgerechnet bis» als Grund', async () => {
			calls = fakeBff(({ method }) =>
				method === 'PUT' ? [409, refused] : [200, { contracts: [] }]
			);
			await open();
			await endOn('31.12.2024');
			click('contract-end-past-confirm');
			await settle();
			await save();
			expect(byTestId('form-error')!.textContent).not.toContain('ausserhalb von Dwello');
			// code review C-13: the button still leads to the wizard
			calls = fakeBff(({ method }) => (method === 'PUT' ? [200, {}] : [200, { contracts: [] }]));
			click('delete-draft-and-save');
			await settle();
			expect(goto).toHaveBeenCalledWith(
				'/statements/generate?building=b1&start=2025-01-01&end=2025-12-31'
			);
		});

		// Haiku-Review R5: ohne die Mietverträge der Wohnung ist eine Überschneidung nicht auszuschliessen
		it('löscht keinen Entwurf, wenn die Mietverträge der Wohnung nicht geladen werden konnten', async () => {
			calls = fakeBff(({ method }) => (method === 'PUT' ? [409, refused] : [500, {}]));
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();
			click('delete-draft-and-save');
			await settle();
			expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
			// Haiku-Review N2: die Meldung sagt, was fehlt und was zu tun ist
			expect(byTestId('form-error')!.textContent).toContain(
				'Dwello hat den Entwurf nicht gelöscht: Die anderen Mietverträge dieser Wohnung liessen sich nicht laden, darum lässt sich nicht prüfen, ob die Wohnung frei ist.'
			);
			// #669 (code review C-2, fach-review V-6): «Erneut versuchen» stands at the top of the page now; #1143: words of the #666 hint
			expect(byTestId('form-error')!.textContent).toContain(
				'Laden Sie die Mietverträge oben auf der Seite mit «Erneut versuchen» und löschen Sie den Entwurf danach noch einmal.'
			);
			// review #151 R-1: the text sends the landlord back to this button after «Erneut versuchen»
			expect(byTestId('delete-draft-and-save')).not.toBeNull();
		});

		// Review K-2: das Angebot gehört zu den abgelehnten Werten
		it('nimmt das Angebot zurück, sobald ein Feld geändert ist', async () => {
			calls = fakeBff(({ method }) =>
				method === 'PUT' ? [409, refused] : [200, { contracts: [] }]
			);
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();
			expect(byTestId('delete-draft-and-save')).not.toBeNull();
			type('contract-base-rent-input', '980');
			await settle();
			expect(byTestId('delete-draft-and-save')).toBeNull();
			// Haiku-Review P1: die Meldung verweist auf den Knopf unten, sie geht mit ihm
			expect(byTestId('form-error')).toBeNull();
		});

		// Review K-2: eine Überschneidung lehnte das Speichern nach dem Löschen ab; der Entwurf bleibt
		it('löscht keinen Entwurf, solange sich der Zeitraum überschneidet', async () => {
			calls = fakeBff(({ method }) => {
				if (method === 'PUT') return [409, refused];
				return [200, { contracts: [{ id: 'c2', startDate: '2025-02-01', endDate: null }] }];
			});
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();
			click('delete-draft-and-save');
			await settle();
			expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
			expect(byTestId('form-error')!.textContent).toContain('überschneidet');
		});

		// Haiku-Review: solange die Mietverträge der Wohnung laden, wird nichts gelöscht, und die Meldung sagt es
		it('löscht keinen Entwurf, solange die Mietverträge der Wohnung noch laden', async () => {
			calls = fakeBff(({ method }) =>
				method === 'PUT' ? [409, refused] : [200, { contracts: [] }]
			);
			const answer = globalThis.fetch;
			globalThis.fetch = ((url: string, init?: RequestInit) =>
				String(url).includes('/contracts?apartmentId=a1')
					? new Promise(() => {}) // still loading
					: answer(url, init)) as typeof fetch;
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();
			click('delete-draft-and-save');
			await settle();
			expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
			expect(byTestId('form-error')!.textContent).toContain(
				'Die Mietverträge der Wohnung werden noch geladen.'
			);
		});

		// Haiku-Review: eine Antwort ohne Liste gilt als nicht geladen; der Entwurf bleibt
		it('löscht keinen Entwurf, wenn die Mietverträge der Wohnung keine Liste sind', async () => {
			calls = fakeBff(({ method }) =>
				method === 'PUT' ? [409, refused] : [200, { contracts: 'x' }]
			);
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();
			click('delete-draft-and-save');
			await settle();
			expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
			expect(byTestId('form-error')!.textContent).toContain(
				'Dwello hat den Entwurf nicht gelöscht'
			);
		});

		// Review K-7, #141: ein inzwischen versendeter Entwurf; das Backend lehnt ab und behält ihn, kein zweites Angebot
		it('nennt den Grund, wenn der Entwurf nicht mehr gelöscht werden kann', async () => {
			const drafted = (body: unknown) => !!(body as { deleteDraft?: string }).deleteDraft;
			const sent = { ...refused, statements: [{ ...refused.statements[0], status: 'sent' }] };
			calls = fakeBff(({ method, body }) => {
				if (method === 'PUT') return [409, drafted(body) ? sent : refused];
				return [200, { contracts: [] }];
			});
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();
			click('delete-draft-and-save');
			await settle();
			expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
			expect(byTestId('form-error')!.textContent).toContain(
				'Die Nebenkostenabrechnung NK-2025-0003 (versendet) wurde mit den bisherigen Vertragsdaten berechnet.'
			);
			expect(byTestId('delete-draft-and-save')).toBeNull();
		});

		// A-10: der einzige Entwurf wird mit dem Speichern gelöscht (#141: in einem Schritt), danach geht es in den Assistenten
		it('löscht den Entwurf, speichert und öffnet den Assistenten für Gebäude und Periode', async () => {
			calls = fakeBff(({ method, body }) => {
				if (method === 'PUT')
					return (body as { deleteDraft?: string }).deleteDraft ? [200, {}] : [409, refused];
				return [200, { contracts: [] }];
			});
			await open();
			await endOn('31.03.2025');
			click('contract-end-past-confirm');
			await settle();
			await save();
			click('delete-draft-and-save');
			await settle();

			expect(
				calls
					.filter((c) => c.method !== 'GET')
					.map((c) => [c.method, c.path, (c.body as { deleteDraft?: string }).deleteDraft])
			).toEqual([
				['PUT', '/contracts/c1', undefined],
				['PUT', '/contracts/c1', 's1']
			]);
			expect(goto).toHaveBeenCalledWith(
				'/statements/generate?building=b1&start=2025-01-01&end=2025-12-31'
			);
		});
	});

	// A-1: ein gekündigter Mietvertrag bleibt unbefristet, bis die Kündigung aufgehoben wird
	describe('Gekündigter Mietvertrag', () => {
		const duration = (value: string) =>
			document.querySelector<HTMLInputElement>(`input[name="duration"][value="${value}"]`)!;

		it('zeigt die Kündigung statt einer Befristung', async () => {
			await open('2099-03-31', true);
			expect(duration('terminated').checked).toBe(true);
			expect(byTestId('contract-duration')!.textContent).toContain(
				'Unbefristet, gekündigt auf den 31.03.2099'
			);
		});

		it('bleibt beim Speichern gekündigt', async () => {
			await open('2099-03-31', true);
			type('contract-base-rent-input', '980');
			await save();
			expect(puts()[0].body).toMatchObject({ endDate: '2099-03-31', terminated: true });
		});

		it('hebt die Kündigung auf und nennt die Folge', async () => {
			await open('2099-03-31', true);
			expect(byTestId('contract-duration')!.textContent).toContain(
				'Der Mietvertrag läuft dann ohne Ende weiter.'
			);
			click(duration('unlimited'));
			await settle();
			await save();
			expect(puts()[0].body).toMatchObject({ endDate: null, terminated: false });
			expect(get(toasts).map((t) => t.message)).toEqual([
				'Kündigung von Anna Keller aufgehoben. Der Mietvertrag läuft ohne Ende weiter.'
			]);
		});

		it('wird befristet, wenn der Liegenschaftsverwalter «Befristet» wählt', async () => {
			await open('2099-03-31', true);
			click(duration('limited'));
			await settle();
			await save();
			expect(puts()[0].body).toMatchObject({ endDate: '2099-03-31', terminated: false });
		});

		it('bietet bei einem nicht gekündigten Mietvertrag keine Kündigung an', async () => {
			await open('2099-03-31');
			expect(document.querySelector('input[name="duration"][value="terminated"]')).toBeNull();
			type('contract-base-rent-input', '980');
			await save();
			expect(puts()[0].body).toMatchObject({ terminated: false });
		});
	});

	// #668 (Sven S-3, code review 668-s3 C-1): ein Screenreader hört das Monatlich total, wenn das Tippen pausiert,
	// nicht bei jeder Ziffer
	it('sagt das Monatlich total erst an, wenn das Tippen pausiert', async () => {
		await open();
		const heard = new Set<string>();
		const listen = () =>
			document.querySelectorAll('[role="status"]').forEach((region) => {
				const text = region.textContent!.replace(/\s+/g, ' ').trim();
				if (text.includes('Monatlich total')) heard.add(text);
			});
		vi.useFakeTimers();
		try {
			for (const value of ['1', '14', '145', '1450']) {
				type('contract-base-rent-input', value);
				listen();
			}
			vi.advanceTimersByTime(1000);
			flushSync();
			listen();
		} finally {
			vi.useRealTimers();
		}
		expect([...heard]).toEqual(['Monatlich total CHF 1’600.00']); // with the saved Akonto of 150
	});

	// #668 (Persona Sven 668 P-2): «2x0» is no amount, so no total is announced for it
	it('sagt kein Monatlich total an, solange ein Betrag keiner ist', async () => {
		await open();
		vi.useFakeTimers();
		try {
			type('contract-advance-payment-input', '2x0');
			vi.advanceTimersByTime(1000);
			flushSync();
		} finally {
			vi.useRealTimers();
		}
		expect(byTestId('contract-monthly-total-announced')!.textContent!.trim()).toBe('');
	});

	// #668 (fallback review on #1150): a total heard before does not stay readable once an amount is none
	it('nimmt ein angesagtes Monatlich total zurück, sobald ein Betrag keiner ist', async () => {
		await open();
		vi.useFakeTimers();
		try {
			type('contract-advance-payment-input', '200');
			vi.advanceTimersByTime(1000);
			flushSync();
			expect(byTestId('contract-monthly-total-announced')!.textContent).toContain('CHF');
			const heard = byTestId('contract-monthly-total-announced')!.textContent;
			type('contract-advance-payment-input', '2x0');
			flushSync();
			expect(byTestId('contract-monthly-total-announced')!.textContent!.trim()).toBe('');
			// the same total as before the typo is heard again once the amount is fixed (code review C-2)
			type('contract-advance-payment-input', '200');
			vi.advanceTimersByTime(1000);
			flushSync();
			expect(byTestId('contract-monthly-total-announced')!.textContent).toBe(heard);
		} finally {
			vi.useRealTimers();
		}
	});

	// #668 (Persona Sven N-3, code review n-4, decided by the product owner): leaving with unsaved changes asks
	describe('Verlassen mit ungespeicherten Änderungen', () => {
		// the page's last beforeNavigate, called as SvelteKit calls it before a navigation
		const navigate = (type = 'link', delta?: number, path = '/contracts') => {
			const cancel = vi.fn();
			const leave = vi.mocked(beforeNavigate).mock.calls.at(-1)![0];
			leave({ cancel, type, delta, to: { url: new URL(`http://localhost${path}`) } } as never);
			flushSync();
			return cancel;
		};
		const dialog = () => document.querySelector('[role="dialog"]');

		it('lässt ohne Änderung gehen', async () => {
			await open();
			expect(navigate()).not.toHaveBeenCalled();
			expect(dialog()).toBeNull();
		});

		it('fragt nach einer Änderung und geht erst nach «verwerfen»', async () => {
			await open();
			type('contract-base-rent-input', '980');
			expect(navigate()).toHaveBeenCalled();
			expect(dialog()!.textContent).toContain('Änderungen verwerfen?');
			expect(dialog()!.textContent).toContain(
				'Ihre Änderungen sind noch nicht gespeichert und gehen verloren. Der Mietvertrag bleibt, wie er zuletzt gespeichert wurde.'
			);
			click('contract-leave-confirm');
			await settle();
			expect(goto).toHaveBeenCalledWith(new URL('http://localhost/contracts'));
			expect(navigate('goto')).not.toHaveBeenCalled(); // the navigation it started is not asked again
		});

		// the form is compared with its saved state (fach review 668-n3)
		it('lässt gehen, wenn eine Änderung wieder zurückgenommen ist', async () => {
			await open();
			const saved = byTestId<HTMLInputElement>('contract-base-rent-input')!.value;
			type('contract-base-rent-input', '980');
			type('contract-base-rent-input', saved);
			expect(navigate()).not.toHaveBeenCalled();
		});

		// code review 668-n3 C-2: what would be saved counts, not the order of a list or an empty «Gültig ab»
		it('lässt gehen, wenn eine Nebenkostenart ab- und wieder angekreuzt ist', async () => {
			const categories = [
				{ id: 'k1', name: 'Heizung' },
				{ id: 'k2', name: 'Lift' }
			];
			show(EditPage, { data: { ...data(), categories } } as never);
			await settle();
			click('contract-category-k1');
			click('contract-category-k1');
			click('contract-agreed-from-toggle');
			click('contract-agreed-from-toggle');
			flushSync();
			expect(navigate()).not.toHaveBeenCalled();
		});

		// code review 668-n3 C-1: discarding after «Zurück» goes back, so the next «Zurück» does not reopen the form
		it('geht nach «Zurück» und «verwerfen» im Verlauf zurück', async () => {
			const go = vi.spyOn(history, 'go').mockImplementation(() => {});
			await open();
			type('contract-base-rent-input', '980');
			expect(navigate('popstate', -1)).toHaveBeenCalled();
			click('contract-leave-confirm');
			await settle();
			expect(go).toHaveBeenCalledWith(-1);
			expect(goto).not.toHaveBeenCalled();
			go.mockRestore();
		});

		// code review 668-n3 C-3: a `goto` of another part of the app asks too
		it('fragt auch bei einer Navigation durch Code', async () => {
			await open();
			type('contract-base-rent-input', '980');
			expect(navigate('goto')).toHaveBeenCalled();
		});

		// code review 668-closing C-4: after «Abmelden» or a 401 the session is gone, so nothing could be saved
		it('lässt den Weg zur Anmeldung ohne Rückfrage gehen', async () => {
			await open();
			type('contract-base-rent-input', '980');
			expect(navigate('goto', undefined, '/login')).not.toHaveBeenCalled();
		});

		// fallback review on #1150 (decided by the product owner): «Abmelden» asks before it ends the session
		it('fragt vor dem Abmelden und meldet nach «weiter bearbeiten» nicht ab', async () => {
			await open();
			type('contract-base-rent-input', '980');
			const answer = leaveGuard.ask!();
			flushSync();
			expect(dialog()!.textContent).toContain('Änderungen verwerfen?');
			click('dialog-cancel');
			expect(await answer).toBe(false);
			expect(dialog()).toBeNull();
		});

		it('meldet nach «verwerfen» ab und ohne Änderung ohne Rückfrage', async () => {
			await open();
			expect(await leaveGuard.ask!()).toBe(true);
			type('contract-base-rent-input', '980');
			const answer = leaveGuard.ask!();
			flushSync();
			click('contract-leave-confirm');
			expect(await answer).toBe(true);
		});

		// code review 668-closing C-6: while the save is under way, leaving still asks; it may still be refused
		it('fragt, solange das Speichern läuft', async () => {
			await open();
			type('contract-base-rent-input', '980');
			submit('submit-button');
			flushSync();
			expect(navigate()).toHaveBeenCalled();
			await settle();
		});

		it('behält die Eingabe bei «Weiter bearbeiten»', async () => {
			await open();
			type('contract-base-rent-input', '980');
			navigate();
			click('dialog-cancel');
			flushSync();
			expect(dialog()).toBeNull();
			expect(goto).not.toHaveBeenCalled();
			expect(byTestId<HTMLInputElement>('contract-base-rent-input')!.value).toBe('980');
		});

		it('überlässt beim Schliessen des Tabs die Frage dem Browser', async () => {
			await open();
			type('contract-base-rent-input', '980');
			expect(navigate('leave')).toHaveBeenCalled(); // SvelteKit then shows the browser's own prompt
			expect(dialog()).toBeNull();
		});

		it('fragt nach dem Speichern nicht', async () => {
			await open();
			type('contract-base-rent-input', '980');
			await save();
			expect(goto).toHaveBeenCalledWith('/contracts/c1');
			expect(navigate('goto')).not.toHaveBeenCalled();
		});
	});

	// Sven K1 M1: wer bei einem unbefristeten Mietvertrag «Befristet» wählt, meint oft eine Kündigung
	describe('Hinweis auf «Enddatum erfassen»', () => {
		const choose = async (value: string) => {
			click(document.querySelector<HTMLInputElement>(`input[name="duration"][value="${value}"]`)!);
			await settle();
		};

		it('verweist bei «Befristet» auf «Enddatum erfassen»', async () => {
			await open();
			await choose('limited');
			const hint = byTestId('contract-notice-hint')!;
			// #668 (Persona Helga H15-3, fach review 668-1 V-2): also a move to another apartment
			expect(hint.textContent).toContain('Zieht der Mieter aus oder in eine andere Wohnung?');
			expect(hint.textContent).toContain(
				'Zieht der Mieter in eine andere Ihrer Wohnungen, erfassen Sie danach für diese Wohnung einen neuen Mietvertrag.'
			);
			expect(hint.querySelector('a')!.getAttribute('href')).toBe('/contracts/c1');
		});

		// Persona Sven K2 M1: der Hinweis erscheint erst nach der Wahl; er wird angesagt, der Link sagt, wozu er führt
		// #668 (Persona Helga 668 P-1): the hint comes before the empty Vertragsende, so it is read first
		it('steht vor dem Feld Vertragsende', async () => {
			await open();
			await choose('limited');
			const end = byTestId('end-date-input')!;
			expect(byTestId('contract-notice-hint')!.compareDocumentPosition(end)).toBe(
				Node.DOCUMENT_POSITION_FOLLOWING
			);
		});

		it('sagt den Hinweis an und nennt im Link, was dort zu tun ist', async () => {
			await open();
			const region = document.querySelector('[data-testid="contract-notice-region"]')!;
			expect(region.getAttribute('aria-live')).toBe('polite');
			expect(region.classList.contains('sr-only')).toBe(true); // empty, it takes no gap in the form
			await choose('limited');
			expect(region.classList.contains('sr-only')).toBe(false);
			expect(region.contains(byTestId('contract-notice-hint'))).toBe(true);
			expect(byTestId('contract-notice-hint')!.querySelector('a')!.textContent).toBe(
				'Vertragsende mit «Enddatum erfassen» eintragen' // a move by agreement is no notice (fach review 668-1 V-1)
			);
		});

		it('verweist nicht darauf bei einem befristeten Mietvertrag', async () => {
			await open('2099-12-31');
			expect(byTestId('contract-notice-hint')).toBeNull();
		});
	});
});
