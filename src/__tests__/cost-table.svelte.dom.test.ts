import { describe, it, expect } from 'vitest';
import { flushSync } from 'svelte';
import CostTable from '../routes/statements/[id]/CostTable.svelte';
import { statement } from './helpers/statement';
import { reactiveProps } from './helpers/reactive-props.svelte';
import { allByTestId, show } from './helpers/dom';

describe('Kostenaufstellung', () => {
	// #1366: «Neu berechnen» gives the positions new ids; a card replaced instead of updated left the page shorter for
	// a moment, and WebKit, which keeps no scroll anchor, moved the page by that card's height
	it('behält beim Neuberechnen die Karte und die Zeile jeder Position und zeigt ihre neuen Beträge', () => {
		// as calculated: each position of a category and a key
		const lines = statement().lineItems.map((item, index) => ({
			...item,
			distributionKeyId: `k${index}`
		}));
		const props = reactiveProps({ statement: statement({ lineItems: lines }) });
		show(CostTable, props);
		const before = [...allByTestId('statement-line-card'), ...allByTestId('statement-line-item')];

		props.statement = statement({
			lineItems: lines.map((item) => ({
				...item,
				id: `${item.id}-neu`,
				tenantShare: item.tenantShare + 1
			}))
		});
		flushSync();

		const after = [...allByTestId('statement-line-card'), ...allByTestId('statement-line-item')];
		expect(after).toHaveLength(4);
		expect(after.every((element, index) => element === before[index])).toBe(true);
		expect(after[0].textContent).toContain('1’501.00');
	});

	// code review 1366 C-1: a statement from before #1160/#1255 may hold positions whose category or key was deleted
	it('zeigt zwei Positionen ohne Kategorie mit demselben Verteilschlüssel beide', () => {
		const [first, second] = statement().lineItems;
		show(CostTable, {
			statement: statement({
				lineItems: [
					{ ...first, categoryId: null, distributionKeyId: 'k1' },
					{ ...second, categoryId: null, distributionKeyId: 'k1' }
				] as never
			})
		});

		expect(allByTestId('statement-line-card')).toHaveLength(2);
	});

	// fallback review of #1369: POST /statements/:id/line-items takes any positions, also two of one category and key
	it('zeigt zwei Positionen derselben Kategorie und desselben Verteilschlüssels beide', () => {
		const [first, second] = statement().lineItems;
		show(CostTable, {
			statement: statement({
				lineItems: [
					{ ...first, categoryId: 'c1', distributionKeyId: 'k1' },
					{ ...second, categoryId: 'c1', distributionKeyId: 'k1' }
				]
			})
		});

		expect(allByTestId('statement-line-card')).toHaveLength(2);
		expect(allByTestId('statement-line-item')).toHaveLength(2);
	});
	// #1624: the table from a region of 56rem (a 1440 px window), the cards below; in the table the invoices of a
	// position fold behind its summary, a card keeps them open and names its Kategorie as its title
	describe('als Tabelle und als Karten', () => {
		const withInvoice = () => {
			const [first, second] = statement().lineItems;
			const invoice = { id: 'i1', description: 'Heizöl Lieferung', amount: 900, start: null, end: null };
			return statement({ lineItems: [{ ...first, invoices: [invoice] }, second] as never });
		};

		it('zeigt die Tabelle ab der Breite, in der sie Platz hat, mit engeren Spalten', () => {
			show(CostTable, { statement: statement() });
			const row = allByTestId('statement-line-item')[0];

			expect(row.closest('.hidden')!.className.split(' ')).toContain('@4xl:block');
			expect(allByTestId('statement-line-card')[0].closest('ul')!.className.split(' ')).toContain('@4xl:hidden');
			expect(row.closest('tbody')!.className).toContain('[&_td]:px-2');
		});

		it('klappt in der Tabelle die Rechnungen einer Position hinter «Rechnungen zu …» ein', () => {
			show(CostTable, { statement: withInvoice() });
			const category = withInvoice().lineItems[0].categoryName;
			const folded = allByTestId('statement-line-item')[0].nextElementSibling!.querySelector('details')!;

			expect(folded.open).toBe(false);
			expect(folded.querySelector('summary')!.textContent!.trim()).toBe(`Rechnungen zu ${category}`);
			// display: flex drops the browser's triangle, so a sign of its own shows that it opens and turns when open
			expect(folded.className.split(' ')).toContain('group');
			// Safari before 18.4 keeps its own triangle on a flex summary: hidden, so one sign shows
			expect(folded.querySelector('summary')!.className.split(' ')).toEqual(
				expect.arrayContaining(['list-none', '[&::-webkit-details-marker]:hidden'])
			);
			expect(folded.querySelector('summary svg')!.parentElement!.className).toContain(
				'group-open:rotate-90'
			);
			expect(folded.querySelector('[data-testid="statement-line-invoice-link"]')!.textContent).toBe('Heizöl Lieferung');
			// the card keeps them in view
			expect(allByTestId('statement-line-card')[0].querySelector('details')).toBeNull();
			expect(allByTestId('statement-line-card')[0].textContent).toContain('Heizöl Lieferung');
		});

		it('stellt in der Tabelle den Verteilschlüssel unter seine Kategorie', () => {
			show(CostTable, { statement: statement() });
			const [first] = statement().lineItems;
			const cells = allByTestId('statement-line-item')[0].querySelectorAll('td');

			expect(cells).toHaveLength(6);
			expect([...cells[0].querySelectorAll('span')].map((part) => part.textContent)).toEqual([
				first.categoryName,
				first.distributionKeyName
			]);
			expect(document.querySelector('th')!.textContent!.trim()).toBe('Kategorie, Verteilschlüssel');
		});

		it('nennt die Kategorie als Titel ihrer Karte über die ganze Breite', () => {
			show(CostTable, { statement: statement() });
			const card = allByTestId('statement-line-card')[0];
			const title = card.querySelector('dl > dd')!;

			expect(title.textContent!.trim()).toBe(statement().lineItems[0].categoryName);
			expect(title.className.split(' ')).toEqual(expect.arrayContaining(['col-span-2', 'text-lg']));
			expect(title.className.split(' ')).not.toContain('text-right');
			expect(card.querySelector<HTMLElement>('dl > dt')!.hidden).toBe(true);
		});

		it('stellt die Summen in breiter Ansicht schmal unter die Betragsspalte', () => {
			show(CostTable, { statement: statement() });
			const sums = allByTestId('statement-balance')[0].closest('dl')!;

			expect(sums.className.split(' ')).toEqual(expect.arrayContaining(['@2xl:ml-auto', '@2xl:max-w-xl']));
			expect(sums.closest('.\\@container')).not.toBeNull();
		});
	});
});
