import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushSync } from 'svelte';

// the page's enhance callback, started as SvelteKit starts it when the form is sent
type Done = (opts: {
	update: () => Promise<void>;
	result: object;
	formElement: HTMLFormElement;
}) => Promise<void>;
let onSubmit: () => Done;
vi.mock('$app/forms', () => ({
	enhance: (_form: HTMLFormElement, submit: () => Done) => {
		onSubmit = submit;
		return { destroy() {} };
	}
}));

import OverviewPage from '../routes/config/+page.svelte';
import { show } from './helpers/dom';

const submitted: (string | null)[] = [];
beforeEach(() => {
	submitted.length = 0;
	vi.spyOn(HTMLFormElement.prototype, 'requestSubmit').mockImplementation(function (
		this: HTMLFormElement
	) {
		submitted.push(this.getAttribute('action'));
	});
});

const open = (form: object | null = null) => {
	show(OverviewPage, {
		data: { missing: { company: false, holder: false }, backup: 'off', updateCheck: true, user: { role: 'administrator' } },
		form
	} as never);
	return document.querySelector<HTMLInputElement>('[data-testid="setting-updateCheck"]')!;
};
/** The answer to a sent form, as SvelteKit hands it to the page */
const answer = (done: Done, result: object) =>
	done({
		update: async () => {},
		result,
		formElement: document.querySelector<HTMLFormElement>('form[action="?/updateCheck"]')!
	});

// #1456: the switch of #1453 has no «Speichern»
describe('Suche nach neuen Versionen auf der Übersicht der Einstellungen', () => {
	it('sendet das Formular des Schalters, sobald er umgeschaltet wird', () => {
		open().click();

		expect(submitted).toEqual(['?/updateCheck']);
	});

	// Fallback review of #1460: two saves at once could store the older click last
	it('sendet beim zweiten Umschalten erst, wenn das erste Speichern beantwortet ist, und dann den letzten Stand', async () => {
		const box = open();
		box.click(); // off
		const done = onSubmit();
		box.click(); // on again, while the first save runs
		expect(submitted).toHaveLength(1);

		await answer(done, { type: 'success', data: { updateCheck: false } });

		expect(submitted).toHaveLength(2);
		expect(box.checked).toBe(true);
	});

	it('sendet nach dem Speichern nichts mehr, wenn der Schalter steht, wie gespeichert', async () => {
		const box = open();
		box.click();

		await answer(onSubmit(), { type: 'success', data: { updateCheck: false } });

		expect(submitted).toHaveLength(1);
	});

	// code review settings-overview-1 C-2: a save the backend refused says so at the switch
	it('meldet am Schalter, wenn die Änderung nicht gespeichert wurde', () => {
		const box = open({ error: 'Die Einstellungen konnten nicht gespeichert werden.' });

		expect(
			document.getElementById(box.getAttribute('aria-describedby')!.split(' ')[0])?.textContent
		).toContain('Die Einstellungen konnten nicht gespeichert werden.');
	});

	// Fallback review of #1460: the switch shows what is stored, not the click that was refused
	it('stellt den Schalter nach einem abgelehnten Speichern auf den gespeicherten Stand zurück', async () => {
		const box = open();
		box.click();
		expect(box.checked).toBe(false);

		await answer(onSubmit(), { type: 'failure', status: 502, data: { error: 'x' } });
		flushSync();

		expect(box.checked).toBe(true);
		expect(submitted).toHaveLength(1);
	});
});

// #1628: tiles wide enough to read, none alone in a row, an icon of its own per entry
describe('Kacheln auf der Übersicht der Einstellungen', () => {
	const overview = (backup: 'off' | 'on') => {
		show(OverviewPage, {
			data: { missing: { company: false, holder: false }, backup, updateCheck: true, user: { role: 'administrator' } },
			form: null
		} as never);
		const list = (testid: string) => document.querySelector(`[data-testid="${testid}"]`)!;
		const tiles = (testid: string) => [...list(testid).children] as HTMLElement[];
		return { list, tiles };
	};
	const classes = (element: Element) => element.className.split(' ');

	it('zeigt jeden Eintrag mit einem eigenen Symbol', () => {
		overview('on');
		const shapes = [...document.querySelectorAll('[data-testid^="quick-link-"] > span svg')].map((svg) => svg.innerHTML);
		expect(shapes).toHaveLength(9);
		expect(new Set(shapes).size).toBe(9);
	});

	it('stellt drei Einträge zu dritt und vier zu zweit nebeneinander', () => {
		const { list } = overview('off');
		expect(classes(list('quick-links'))).toContain('@4xl:grid-cols-3');
		expect(classes(list('data-links'))).toContain('@4xl:grid-cols-2');
		expect(classes(list('data-links'))).not.toContain('@4xl:grid-cols-3');
		// by the width of the group, not the window's
		expect(classes(list('data-links').parentElement!)).toContain('@container');
	});

	it('lässt keinen Eintrag allein in einer halben Zeile: der letzte von fünf und der einzige nehmen die ganze', () => {
		const { tiles } = overview('on');
		expect(tiles('data-links')).toHaveLength(5);
		// by CSS: the last entry, when it is the first, third or fifth
		expect(classes(tiles('data-links').at(-1)!)).toContain('@4xl:last:odd:col-span-2');
		expect(classes(tiles('own-links')[0])).toContain('@4xl:last:odd:col-span-2');
		expect(classes(tiles('quick-links').at(-1)!)).not.toContain('@4xl:last:odd:col-span-2');
	});

	it('nutzt die Breite der Seite und hält die Texte lesbar schmal', () => {
		overview('off');
		expect(classes(document.querySelector('[data-testid="config-page"]')!)).toContain('max-w-5xl');
		expect(classes(document.querySelector('[data-testid="config-export-help"]')!)).toContain('max-w-prose');
	});

	it('trennt «Updates» und «Alle Daten exportieren» als eigene Abschnitte der Gruppe ab', () => {
		overview('off');
		const sections = [...document.querySelectorAll('[data-testid="settings-section"]')];
		expect(sections.map((section) => section.querySelector('h3')!.textContent!.trim())).toEqual([
			'Updates',
			'Alle Daten exportieren'
		]);
		for (const section of sections) {
			expect(classes(section)).toEqual(expect.arrayContaining(['border-t', 'border-line', 'pt-6']));
			expect(section.closest('[data-testid="settings-group"]')!.querySelector('h2')!.textContent).toBe('Daten und Sicherheit');
		}
	});
});

// #1527 (Fachreview 1527-3 V-21): demo visitors are Verwalter too, but nobody gave them access to ask
describe('Hinweis für einen Verwalter auf der Übersicht der Einstellungen', () => {
	const hint = (demo: boolean) => {
		show(OverviewPage, {
			data: { missing: { company: false, holder: false }, backup: 'off', updateCheck: true, user: { role: 'manager' }, demo },
			form: null
		} as never);
		return document.querySelector('[data-testid="config-administrator-hint"]')?.textContent ?? '';
	};

	it('nennt, an wen sich der Verwalter wenden kann', () => {
		expect(hint(false)).toContain('wenden Sie sich an die Person, die Ihnen den Zugang zu Dwello gegeben hat');
	});

	it('schickt Besucher der Demo zu niemandem', () => {
		const text = hint(true);
		expect(text).toContain('Weitere Einstellungen öffnet nur ein Administrator');
		expect(text).not.toContain('wenden Sie sich');
	});
});
