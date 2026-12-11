import { describe, expect, it } from 'vitest';
import { createRawSnippet } from 'svelte';
import de from '../../messages/de.json';
import fr from '../../messages/fr.json';
import it_ from '../../messages/it.json';
import en from '../../messages/en.json';
import { splitHelp } from '$lib/ui/field';
import Field from '$lib/ui/Field.svelte';
import MoreHelp from '$lib/ui/MoreHelp.svelte';
import PageHeader from '$lib/ui/PageHeader.svelte';
import { byTestId, show } from './helpers/dom';

const languages = { de, fr, it: it_, en } as Record<string, Record<string, string>>;
const text = (html: string) => createRawSnippet(() => ({ render: () => html }));

// #1627: the start of a long help stays at the field, the rest stands word for word behind «Mehr dazu», closed at first
describe('«Mehr dazu»', () => {
	it('ist anfangs zugeklappt und öffnet mit einer Zeile von 48 px ohne das Dreieck des Browsers', () => {
		show(MoreHelp, { testid: 'more', children: text('<p>Der Rest.</p>') });
		const details = byTestId<HTMLDetailsElement>('more')!;
		expect(details.tagName).toBe('DETAILS');
		expect(details.open).toBe(false);
		const summary = details.querySelector('summary')!;
		expect(summary.textContent!.trim()).toBe('Mehr dazu');
		expect(summary.className.split(' ')).toEqual(
			expect.arrayContaining([
				'flex',
				'min-h-12',
				'list-none',
				'[&::-webkit-details-marker]:hidden'
			])
		);
		expect(summary.querySelector('svg')).not.toBeNull();
		expect(details.textContent).toContain('Der Rest.');
	});

	it('nennt im Titel, was dahinter steht, wo ein Text ihn vorgibt', () => {
		show(MoreHelp, {
			testid: 'more',
			label: 'Mehr dazu: Wert berechnen',
			children: text('<p>x</p>')
		});
		expect(byTestId('more')!.querySelector('summary')!.textContent!.trim()).toBe(
			'Mehr dazu: Wert berechnen'
		);
	});

	it('zeigt am Feld den Anfang der Hilfe mit dem Beispiel und den Rest dahinter', () => {
		show(Field, {
			id: 'days',
			label: 'Zahlungsfrist (Tage)',
			help: 'Wie viele Tage. Erlaubt sind 7 bis 90 Tage.',
			more: 'Gilt für Abrechnungen, die Sie ab jetzt versenden.',
			example: '30',
			children: text('<input id="days" />')
		} as never);
		const help = document.getElementById('days-help')!;
		expect(help.textContent!.replace(/\s+/g, ' ').trim()).toBe(
			'Wie viele Tage. Erlaubt sind 7 bis 90 Tage. Beispiel: 30'
		);
		const more = byTestId<HTMLDetailsElement>('days-help-more')!;
		expect(more.open).toBe(false);
		expect(more.textContent).toContain('Gilt für Abrechnungen, die Sie ab jetzt versenden.');
		expect(help.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		// persona Sven on #1627, P-1: several «Mehr dazu» on a page are told apart by their field
		const summary = more.querySelector('summary')!;
		expect(summary.getAttribute('aria-label')).toBe('Mehr dazu: Zahlungsfrist (Tage)');
		expect(summary.textContent!.trim()).toBe('Mehr dazu');
	});

	it('zeigt unter dem Seitentitel den Anfang und den Rest dahinter', () => {
		show(PageHeader, {
			title: 'Dokumente',
			purpose: 'Briefe an Mieter.',
			purposeMore: createRawSnippet(() => ({
				render: () => '<p data-testid="more">Markieren Sie.</p>'
			}))
		} as never);
		expect(byTestId('page-purpose')!.textContent!.trim()).toBe('Briefe an Mieter.');
		expect(byTestId('more')!.parentElement!.className).toBe('max-w-prose');
	});
});

describe('Schnitt einer langen Hilfe', () => {
	it('teilt nach ganzen Sätzen und ändert kein Wort', () => {
		expect(splitHelp('Eins. Zwei! Drei? Vier.', 2)).toEqual(['Eins. Zwei!', 'Drei? Vier.']);
		expect(splitHelp('Nur ein Satz.', 2)).toEqual(['Nur ein Satz.', '']);
	});

	it('trennt weder nach einem Datum noch nach «Art.» vor einer Ziffer', () => {
		expect(splitHelp('Am 31.12., den Wert (Art. 4 Absatz 3 VMWG). Dann weiter.', 1)).toEqual([
			'Am 31.12., den Wert (Art. 4 Absatz 3 VMWG).',
			'Dann weiter.'
		]);
	});

	// the cut is the same sentence in every language (Fachreview 1627-1): [keys of one help, sentences kept, sentences in all]
	const cuts: [string[], number, number][] = [
		[['buildings_fuel_intro'], 3, 7],
		[['buildings_fuel_intro_july_june'], 3, 7],
		[['buildings_fuel_intro_november_october'], 3, 7],
		[['settings_reminder_days_help'], 2, 4],
		[['documents_upload_where', 'documents_purpose'], 2, 4]
	];
	it.each(cuts)('teilt %j in jeder Sprache am selben Satz', (keys, keep, all) => {
		for (const [language, messages] of Object.entries(languages)) {
			const whole = keys.map((key) => messages[key]).join(' ');
			const [first, rest] = splitHelp(whole, keep);
			expect(`${first} ${rest}`, language).toBe(whole);
			expect(splitHelp(whole, all)[1], language).toBe('');
			expect(splitHelp(whole, all - 1)[1], language).not.toBe('');
		}
	});

	// texts the fach-reviewer gave word for word (report more-fachreview-1, V-5 and V-6)
	it('nennt im Titel von «Mehr dazu», was beim Tankbestand und beim Mietvertrag dahinter steht', () => {
		expect(
			[de, fr, it_, en].map((messages) => (messages as Record<string, string>).buildings_fuel_more)
		).toEqual([
			'Mehr dazu: Wert berechnen, Ablesen nach dem Stichtag',
			'En savoir plus : calculer la valeur, relevé après la date de référence',
			'Maggiori informazioni: calcolare il valore, lettura dopo la data di riferimento',
			'More about this: calculating the value, reading the level after the reading date'
		]);
		expect(
			[de, fr, it_, en].map(
				(messages) => (messages as Record<string, string>).contracts_parties_fixed_more
			)
		).toEqual([
			'Mehr dazu: Tod des Mieters, Eintritt eines anderen',
			'En savoir plus : décès du locataire, reprise du bail par un tiers',
			'Maggiori informazioni: decesso dell’inquilino, subentro di un terzo',
			'More about this: death of the tenant, someone else taking over'
		]);
		expect(
			[de, fr, it_, en].map((messages) => (messages as Record<string, string>).ui_more)
		).toEqual(['Mehr dazu', 'En savoir plus', 'Maggiori informazioni', 'More about this']);
	});
});
