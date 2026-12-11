import { describe, expect, it } from 'vitest';
import DetailColumns from '$lib/ui/DetailColumns.svelte';
import { byTestId, show } from './helpers/dom';
import { markup } from './helpers/snippet';

const classes = (element: Element) => element.className.split(/\s+/);
const columns = (props: object = {}) =>
	show(DetailColumns, {
		main: markup('<p id="list">Mietverträge</p>'),
		side: markup('<p id="facts">Kontakt</p>'),
		...props
	});

// #1625: one template for detail pages
describe('Spalten einer Detailseite', () => {
	it('stellt die Stammdaten in die schmale Spalte rechts und den Inhalt in die breite links', () => {
		columns();
		const main = byTestId('detail-main')!;
		const side = byTestId('detail-side')!;

		expect(main.querySelector('#list')).not.toBeNull();
		expect(side.querySelector('#facts')).not.toBeNull();
		expect(classes(main.parentElement!)).toEqual(
			expect.arrayContaining(['grid', 'items-start', 'gap-8', '@4xl:grid-cols-3'])
		);
		// the third column is the last one: the wide column fills the first two
		expect(classes(main)).toContain('@4xl:col-span-2');
		expect(classes(side)).toContain('@4xl:order-last');
	});

	it('richtet sich nach der Breite seines Bereichs, nicht nach der des Fensters', () => {
		columns();
		expect(classes(byTestId('detail-main')!.parentElement!.parentElement!)).toContain('@container');
	});

	it('zeigt die Stammdaten auf dem Telefon zuerst', () => {
		columns();
		const side = byTestId('detail-side')!;
		expect(side.nextElementSibling).toBe(byTestId('detail-main'));
	});

	it('zeigt den Inhalt zuerst, wo er selbst die Stammdaten trägt', () => {
		columns({ mainFirst: true });
		const main = byTestId('detail-main')!;
		expect(main.nextElementSibling).toBe(byTestId('detail-side'));
	});

	it('stapelt die Karten jeder Spalte, ohne dass eine die Spalte verbreitert', () => {
		columns();
		for (const column of [byTestId('detail-main')!, byTestId('detail-side')!]) {
			expect(classes(column)).toEqual(
				expect.arrayContaining(['flex', 'min-w-0', 'flex-col', 'gap-8'])
			);
		}
	});
});
