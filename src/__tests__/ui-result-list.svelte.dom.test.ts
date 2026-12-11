import { describe, expect, it } from 'vitest';
import { row } from '$lib/ui/ResultList.svelte';

const classes = (value: string) => value.split(/\s+/);

// #1626: one row grid for all lists: name and addition, context, amount, status, action
describe('Zeile einer Liste', () => {
	it('stellt die Teile nebeneinander, wo die Liste 56rem breit ist', () => {
		expect(classes(row.item)).toEqual(
			expect.arrayContaining([
				'relative',
				'flex',
				'flex-wrap',
				'@4xl:flex-nowrap',
				'@4xl:items-center'
			])
		);
		expect(classes(row.name)).toEqual(
			expect.arrayContaining(['min-w-0', 'flex-1', '@4xl:basis-0'])
		);
		for (const part of [
			row.context,
			row.contextLine,
			row.amount,
			row.amounts,
			row.status,
			row.action
		]) {
			expect(classes(part)).toContain('@4xl:shrink-0');
			expect(classes(part)).toContain('@4xl:order-none');
		}
	});

	it('gibt Betrag und Status eine feste Breite, der Betrag rechtsbündig', () => {
		expect(classes(row.amount)).toEqual(
			expect.arrayContaining(['tabular-nums', 'text-right', '@4xl:w-40'])
		);
		// two amounts with their labels need more room
		expect(classes(row.amounts)).toEqual(
			expect.arrayContaining(['tabular-nums', 'text-right', '@4xl:w-64'])
		);
		expect(classes(row.status)).toContain('@4xl:w-40');
	});

	it('stellt auf dem Telefon den Betrag neben den Namen, darunter Zusatz und Status', () => {
		// by order, so the reading order in the page stays name, context, amount, status, action
		expect(classes(row.name)).toEqual(
			expect.arrayContaining(['order-1', 'basis-1/2', '@4xl:order-none'])
		);
		expect(classes(row.amount)).toContain('order-2');
		// a long amount line (a part payment in Italian) breaks instead of widening the page
		expect(classes(row.amount)).not.toContain('shrink-0');
		expect(classes(row.context)).toEqual(
			expect.arrayContaining(['order-3', 'flex-1', 'basis-1/2'])
		);
		expect(classes(row.status)).toContain('order-4');
		expect(classes(row.action)).toEqual(expect.arrayContaining(['relative', 'order-5', 'ml-auto']));
	});

	it('lässt jedem Teil die Textfarbe seiner Zeile, damit ein Spaltenkopf gedämpft bleibt', () => {
		for (const part of Object.values(row)) expect(part).not.toMatch(/(^| )text-ink/);
	});

	it('gibt dem Zusatz eine Zeile für sich, wo Status und Aktion zusammen eine brauchen', () => {
		expect(classes(row.contextLine)).toContain('basis-full');
		expect(classes(row.contextLine)).not.toContain('basis-1/2');
	});
});
