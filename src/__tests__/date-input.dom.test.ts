import { describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import DateInput from '$lib/ui/DateInput.svelte';
import { byTestId, fireEvent, show } from './helpers/dom';
import { reactiveProps } from './helpers/reactive-props.svelte';
import { focusFirstError } from '$lib/ui/focus-error';

// the example is the last day of this year: never in the past
const example = `31.12.${new Date().getFullYear()}`;
const field = () => byTestId<HTMLInputElement>('date-input')!;
const describedBy = () =>
	(field().getAttribute('aria-describedby') ?? '')
		.split(' ')
		.map((id) => document.getElementById(id)?.textContent?.trim());

/** The field with its value bound, as a page binds it */
function date(value = '', props: Record<string, unknown> = {}) {
	const bound = { value };
	show(DateInput, {
		id: 'invoiceDate',
		label: 'Rechnungsdatum',
		testid: 'date-input',
		...props,
		get value() {
			return bound.value;
		},
		set value(v: string) {
			bound.value = v;
		}
	});
	return bound;
}

function type(text: string) {
	fireEvent(field(), 'input', text);
}

describe('Datumsfeld TT.MM.JJJJ', () => {
	// #455 (#268): a screen reader read an empty paragraph under «Die KI ist unsicher …» (persona Marco of #222)
	it('hat unter dem Feld keinen leeren Absatz', () => {
		date('2026-03-31', { note: { text: 'Die KI ist unsicher. Bitte prüfen Sie den Wert.', testid: 'date-unsure' } });
		// an empty paragraph hidden while empty (empty:hidden) is not in the accessibility tree
		const empty = [...document.querySelectorAll('p')].filter((p) => !p.textContent!.trim() && !p.classList.contains('empty:hidden'));
		expect(empty).toEqual([]);
	});

	// «31.12.2024» Taste für Taste: «31.12.20» war schon ein Datum (2020) und wurde angesagt und geprüft
	it('übernimmt ein zweistelliges Jahr erst beim Verlassen, nicht beim Tippen', () => {
		const bound = date();

		type('31.12.20');
		expect(bound.value).toBe('');
		type('31.12.2024');
		expect(bound.value).toBe('2024-12-31');

		type('31.12.24');
		expect(bound.value).toBe('');
		field().dispatchEvent(new Event('blur'));
		flushSync();
		expect(bound.value).toBe('2024-12-31');
		expect(field().value).toBe('31.12.2024');
	});

	// «1.12» ohne Jahr gibt es sehr wohl: die Meldung sagt, was fehlt
	it('sagt beim Verlassen, dass das Jahr fehlt', () => {
		date();
		type('1.12');
		field().dispatchEvent(new Event('blur'));
		flushSync();

		expect(describedBy()).toContain(`Es fehlt das Jahr. Bitte geben Sie das Datum als TT.MM.JJJJ ein, zum Beispiel 01.12.${new Date().getFullYear()}.`);
	});

	// «1. Dezember 2026» gibt es: das Format ist das Problem, nicht das Datum
	it.each(['1. Dezember 2026', '1/12/2026'])('sagt bei «%s», in welchem Format das Datum einzugeben ist', (typed) => {
		date();
		type(typed);
		field().dispatchEvent(new Event('blur'));
		flushSync();

		expect(describedBy()).toContain(`Bitte geben Sie das Datum in Ziffern als TT.MM.JJJJ ein, zum Beispiel ${example}.`);
	});

	// Mitten im Text bearbeitet (Monat gelöscht): der Text bleibt, wie getippt, der Cursor springt nicht ans Ende
	it('lässt eine Bearbeitung mitten im Datum unverändert', () => {
		date('2024-12-31');

		field().value = '31..2024';
		field().setSelectionRange(3, 3);
		field().dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();

		expect(field().value).toBe('31..2024');
		expect(field().selectionStart).toBe(3);
	});

	// Senden per Enter, ohne das Feld zu verlassen: das Datum wird geprüft und mit vierstelligem Jahr gesendet
	it('prüft beim Senden und sendet ein zweistelliges Jahr ausgeschrieben', () => {
		const form = document.createElement('form');
		document.body.append(form);
		let sent: string | null = null;
		show(DateInput, { id: 'paidDate', label: 'Bezahlt am', name: 'paidDate', testid: 'date-input' }, form);
		form.addEventListener('submit', (event) => {
			event.preventDefault();
			sent = String(new FormData(form).get('paidDate'));
		});

		type('31.12.24');
		form.requestSubmit();
		expect(sent).toBe('2024-12-31');

		type('30022025');
		form.requestSubmit();
		flushSync();
		expect(describedBy()).toContain(
			`Dieses Datum gibt es nicht. Bitte geben Sie es als TT.MM.JJJJ ein, zum Beispiel ${example}.`
		);
	});

	it('zeigt das Datum als TT.MM.JJJJ in einem Textfeld mit Zifferntastatur, unabhängig von der Sprache des Browsers', () => {
		date('2024-12-31');

		expect(field().type).toBe('text');
		expect(field().inputMode).toBe('numeric');
		expect(field().value).toBe('31.12.2024');
		expect(describedBy()).toContain(`Format TT.MM.JJJJ. Beispiel: ${example}`);
	});

	it('nennt das Datum in Worten unter dem Feld', () => {
		date('2024-12-31');

		expect(byTestId('date-input-words')!.textContent).toContain('Dienstag, 31. Dezember 2024');
	});

	// Fehler behoben: wer die Punkte selbst tippt, bekam nach dem automatischen Punkt «31..12.2024»
	it('nimmt einen selbst getippten Punkt nach dem automatischen nicht doppelt', () => {
		const bound = date();

		type('31');
		type('31..');
		expect(field().value).toBe('31.');
		type('31.12..');
		expect(field().value).toBe('31.12.');
		type('31.12.2024');
		expect(bound.value).toBe('2024-12-31');
	});

	// Fehler behoben: nach dem Speichern leert das Formular die Felder, das Datum blieb versteckt stehen
	it('leert sich mit dem Formular, auch das gesendete Datum und die Worte', () => {
		const form = document.createElement('form');
		document.body.append(form);
		show(
			DateInput,
			{
				id: 'stockDate',
				label: 'Stichtag',
				name: 'readingDate',
				value: '2001-06-15',
				testid: 'date-input'
			},
			form
		);

		form.reset();
		flushSync();

		expect(field().value).toBe('');
		expect(form.querySelector<HTMLInputElement>('input[name=readingDate]')!.value).toBe('');
		expect(byTestId('date-input-words')!.textContent!.trim()).toBe('');
	});

	// Nach einer Fehlermeldung beim Speichern prüft das Feld ein neu getipptes Datum beim Verlassen
	it('meldet ein unmögliches Datum auch nach einer Fehlermeldung beim Speichern', () => {
		date('', { error: 'Bitte geben Sie ein Datum ein.' });

		type('30022025');
		field().dispatchEvent(new Event('blur'));
		flushSync();

		expect(describedBy()).toContain(
			`Dieses Datum gibt es nicht. Bitte geben Sie es als TT.MM.JJJJ ein, zum Beispiel ${example}.`
		);
	});

	// Screenreader: das Datum in Worten gehört zum Feld, der Fehler beim Verlassen wird angesagt
	it('verbindet das Datum in Worten mit dem Feld und sagt einen Fehler beim Verlassen an', () => {
		date('2024-12-31');
		expect(describedBy()).toContain('Dienstag, 31. Dezember 2024');

		type('30.02.2025');
		field().dispatchEvent(new Event('blur'));
		flushSync();
		expect(document.querySelector('[aria-live="assertive"]')!.textContent).toContain(
			'Dieses Datum gibt es nicht.'
		);
	});

	// angesagt, danach steht der Fehler nur noch einmal da, unter dem Feld (Persona Anna)
	it('nimmt die Ansage nach einem Moment zurück', () => {
		vi.useFakeTimers();
		try {
			date();
			type('30.02.2025');
			field().dispatchEvent(new Event('blur'));
			flushSync();
			const spoken = () => document.querySelector('[aria-live="assertive"]')!.textContent;
			expect(spoken()).toContain('Dieses Datum gibt es nicht.');
			vi.advanceTimersByTime(3000);
			flushSync();
			expect(spoken()).toBe('');
			expect(document.body.textContent!.split('Dieses Datum gibt es nicht.').length).toBe(2);
		} finally {
			vi.useRealTimers();
		}
	});

	it('übernimmt ein eingetipptes Datum und setzt die Punkte selbst', () => {
		const bound = date();

		type('31');
		expect(field().value).toBe('31.');
		type('31.12');
		expect(field().value).toBe('31.12.');
		type('31.12.2024');

		expect(bound.value).toBe('2024-12-31');
	});

	it('ergänzt beim Verlassen führende Nullen', () => {
		const bound = date();

		type('1.1.2025');
		field().dispatchEvent(new Event('blur'));
		flushSync();
		flushSync();

		expect(field().value).toBe('01.01.2025');
		expect(bound.value).toBe('2025-01-01');
	});

	it('meldet ein Datum, das es nicht gibt, beim Verlassen des Felds', () => {
		const bound = date();

		type('30.02.2025');
		field().dispatchEvent(new Event('blur'));
		flushSync();
		flushSync();

		expect(bound.value).toBe('');
		expect(field().getAttribute('aria-invalid')).toBe('true');
		expect(describedBy()).toContain(
			`Dieses Datum gibt es nicht. Bitte geben Sie es als TT.MM.JJJJ ein, zum Beispiel ${example}.`
		);
	});

	// #566: WebKit's own check stopped a form without novalidate at the hidden calendar field, so the page's error never showed
	it('überlässt die Prüfung des Formulars der Seite, auch ohne novalidate', () => {
		const form = document.createElement('form');
		document.body.append(form);
		show(DateInput, { id: 'readingDate', label: 'Datum', testid: 'date-input', value: '2024-01-31', min: '2025-01-01' }, form);

		expect(form.checkValidity()).toBe(true);
	});

	it('sendet in einem Formular das Datum als JJJJ-MM-TT', () => {
		date('2024-12-31', { name: 'paymentDeadline' });

		expect(document.querySelector<HTMLInputElement>('input[name="paymentDeadline"]')!.value).toBe(
			'2024-12-31'
		);
		expect(field().name).toBe('');
	});

	it('öffnet auf Wunsch einen Kalender und übernimmt das gewählte Datum', () => {
		const bound = date();
		const calendar = document.querySelector<HTMLInputElement>('input[type="date"]')!;
		calendar.showPicker = vi.fn();

		byTestId('date-input-calendar')!.click();
		expect(calendar.showPicker).toHaveBeenCalled();
		expect(byTestId('date-input-calendar')!.getAttribute('aria-label')).toBe(
			'Kalender für Rechnungsdatum öffnen'
		);

		fireEvent(calendar, 'input', '2025-03-15'); // a picker sends input, then change
		expect(bound.value).toBe('2025-03-15');
		expect(field().value).toBe('15.03.2025');
	});

	// #1653: iOS opens its picker only for a tap that lands on the date field itself, not for a script call on a clipped one
	it('legt das Datumsfeld des Browsers über die Kalender-Taste, damit der Tipp darauf landet (iOS)', () => {
		date();
		const calendar = document.querySelector<HTMLInputElement>('input[type="date"]')!;
		const button = byTestId('date-input-calendar')!;

		expect(calendar.parentElement).toBe(button.parentElement);
		expect(button.parentElement!.className).toContain('hover:bg-sunken'); // the overlay takes the pointer: the button's hover shows on its frame
		expect(calendar.className).toContain('absolute');
		expect(calendar.className).toContain('opacity-0');
		expect(calendar.className).not.toContain('sr-only');
		expect(calendar.getAttribute('aria-hidden')).toBe('true');
		expect(calendar.tabIndex).toBe(-1);

		calendar.showPicker = vi.fn();
		calendar.click(); // a mouse click on a desktop browser needs the call
		expect(calendar.showPicker).toHaveBeenCalled();
	});

	// #1629: the field is as wide as a text field beside it; the calendar button stands inside its frame, at the right
	it('zeigt die Kalender-Taste im Rahmen des Feldes, das so breit ist wie ein Textfeld', () => {
		date();
		const frame = byTestId('date-input-calendar')!.closest('.absolute')!;

		expect(frame.parentElement).toBe(field().parentElement);
		expect(frame.parentElement!.className).toContain('relative');
		expect(frame.className).toContain('right-0');
		expect(frame.className).toContain('size-12'); // the 48 px target stays
		expect(frame.className).toContain('bg-clip-padding'); // its hover leaves the field's border visible
		expect(field().className).toContain('w-full');
		expect(field().className).toContain('pr-14'); // a typed date never runs under the button
	});
});

// #743: a page error is said once: by the field's description where the focus lands in it, else by the live region
describe('Datumsfeld: Ansage eines Fehlers der Seite', () => {
	const spoken = () => document.querySelector('[aria-live="assertive"]')!.textContent!.trim();
	const later = () => new Promise((resolve) => setTimeout(resolve, 600)); // past the focus move of the page
	const page = () => {
		const props = reactiveProps({ id: 'invoiceDate', label: 'Rechnungsdatum', testid: 'date-input', value: '', error: '' });
		show(DateInput, props);
		return props;
	};
	const enter = () => {
		field().focus();
		field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		flushSync();
	};

	// Persona Sven P-1: the live region and the field's description said «Bitte geben Sie ein Datum ein» twice
	it('sagt einen Fehler der Seite nicht noch einmal an, wenn der Fokus ins Feld springt', async () => {
		const props = page();
		props.error = 'Bitte geben Sie ein Datum ein.';
		await focusFirstError(document.body);
		await later();

		expect(describedBy()).toContain('Bitte geben Sie ein Datum ein.');
		expect(spoken()).toBe('');
	});

	// code review 743-1 C-1: after Enter the page focuses the field anew, so its description is read again
	it('sagt einen Fehler der Seite nach Enter nicht noch einmal an, wenn die Seite den Fokus neu setzt', async () => {
		const props = page();
		enter();
		props.error = 'Bitte geben Sie ein Datum ein.';
		await focusFirstError(document.body);
		await later();

		expect(spoken()).toBe('');
	});

	// code review 743-2 C-5: the focus landed in another field with an error, whose description is read; said here too,
	// it broke into that one
	it('sagt einen Fehler der Seite nicht an, wenn der Fokus in einem anderen Feld mit Fehler landet', async () => {
		const props = page();
		const other = document.createElement('input');
		other.setAttribute('aria-invalid', 'true');
		document.body.prepend(other);
		props.error = 'Bitte geben Sie ein Datum ein.';
		flushSync();
		other.focus();
		await later();

		expect(spoken()).toBe('');
		other.remove();
	});

	// a page that leaves the focus where it was (on its button): only the live region says the field's error
	it('sagt einen Fehler der Seite an, wenn der Fokus nicht ins Feld kommt', async () => {
		const props = page();
		props.error = 'Bitte geben Sie ein Datum ein.';
		flushSync();
		await later();

		expect(spoken()).toBe('Bitte geben Sie ein Datum ein.');
	});

	// code review 743-1 C-2: the field shows its own error, so the live region says that one, as on the base
	it('sagt nach Enter auf einem falschen Datum den Fehler des Feldes an, nicht den der Seite', async () => {
		const props = page();
		type('30.02.2025');
		enter();
		props.error = 'Bitte geben Sie ein Datum ein.';
		flushSync();
		await later();

		expect(spoken()).toContain('Dieses Datum gibt es nicht.');
	});

	// Persona Sven P-2: after a wrong date was cleared, the live region said the old page error, the field none
	it('sagt den alten Fehler der Seite nicht mehr an, sobald das Feld geändert ist', async () => {
		const props = page();
		props.error = 'Bitte geben Sie ein Datum ein.';
		flushSync();
		await later();
		type('30.02.2025');
		field().dispatchEvent(new Event('blur'));
		flushSync();
		expect(spoken()).toContain('Dieses Datum gibt es nicht.');

		type('');
		flushSync();

		expect(byTestId('form-error')).toBeNull();
		expect(spoken()).toBe('');
	});
});
