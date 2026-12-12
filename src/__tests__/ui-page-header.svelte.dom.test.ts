import { afterEach, describe, expect, it } from 'vitest';
import { createRawSnippet, flushSync, getAllContexts, mount, unmount } from 'svelte';
import Button from '$lib/ui/Button.svelte';
import PageHeader from '$lib/ui/PageHeader.svelte';
import { show } from './helpers/dom';
import { markup } from './helpers/snippet';

const classes = (element: Element) => element.className.split(/\s+/);

// #1623: one page header for all pages
describe('Seitenkopf', () => {
	it('stellt die Aktionen auf die Zeile des Titels und den Zweck in voller Breite darunter', () => {
		show(PageHeader, {
			title: 'Anna Keller',
			purpose: 'Kontaktdaten und Mietverhältnis.',
			action: markup('<a href="/a">Bearbeiten</a>')
		});
		const heading = document.querySelector('h1')!;
		const purpose = document.querySelector('[data-testid="page-purpose"]')!;
		const actions = document.querySelector('[data-testid="page-header-actions"]')!;

		expect(heading.parentElement).toBe(actions.parentElement);
		expect(classes(heading.parentElement!)).toEqual(
			expect.arrayContaining([
				'md:flex-row',
				'md:flex-wrap',
				'md:items-start',
				'md:justify-between'
			])
		);
		// its own flex item at full width: on the text itself, max-w-prose would cap the basis and let it stand
		// beside a short title (outside review G-1)
		expect(classes(purpose.parentElement!)).toEqual(
			expect.arrayContaining(['md:order-last', 'md:basis-full'])
		);
		expect(classes(purpose)).toContain('max-w-prose');
		expect(purpose.parentElement!.parentElement).toBe(heading.parentElement);
	});

	it('zeigt den Titel unter der Breite des Menüs mit 24 px, darüber mit 30 px', () => {
		show(PageHeader, { title: 'Nebenkostenabrechnungen' });

		expect(classes(document.querySelector('h1')!)).toEqual(
			expect.arrayContaining(['text-2xl', 'md:text-3xl'])
		);
	});

	it('lässt im Brotkrumenpfad auf dem Telefon die aktuelle Seite weg', () => {
		show(PageHeader, {
			title: 'Bearbeiten',
			trail: [
				{ href: '/tenants', label: 'Mieter' },
				{ href: '/tenants/1', label: 'Anna Keller' }
			]
		});
		const entries = [...document.querySelectorAll('nav li')];
		const separators = entries.map((entry) =>
			entry.querySelector('[data-testid="breadcrumb-separator"]')
		);

		expect(classes(entries[2])).toEqual(expect.arrayContaining(['hidden', 'md:block']));
		expect(classes(separators[0]!)).not.toContain('hidden');
		expect(classes(separators[1]!)).toEqual(expect.arrayContaining(['hidden', 'md:flex']));
	});
});

describe('Knopf im Seitenkopf', () => {
	type Variant = 'primary' | 'secondary' | 'danger-ghost';
	let shown: ReturnType<typeof mount>[] = [];
	const clear = () => {
		for (const component of shown.reverse()) unmount(component);
		shown = [];
		document.body.innerHTML = '';
	};
	afterEach(clear);
	const button = (variant: Variant, target: Element, context: Map<unknown, unknown>) =>
		shown.push(mount(Button, { target, props: { variant, children: markup('Aktion') }, context }));
	/** The classes of a button of that variant; each call unmounts what the one before mounted (#1633) */
	const render = (variant: Variant, inHeader = true) => {
		clear();
		if (inHeader)
			// the button is a child of the real header: the context is the one PageHeader sets
			shown.push(
				mount(PageHeader, {
					target: document.body,
					props: {
						title: 'Anna Keller',
						action: createRawSnippet(() => ({
							render: () => '<span></span>',
							setup: (slot) => void button(variant, slot, getAllContexts())
						}))
					}
				})
			);
		else button(variant, document.body, new Map());
		flushSync();
		return classes(document.querySelector('button')!);
	};

	it('steht als Hauptaktion auf dem Telefon in der ersten Zeile', () => {
		expect(render('primary')).toEqual(expect.arrayContaining(['order-first', 'sm:order-none']));
		expect(render('secondary')).not.toContain('order-first');
	});

	it('setzt «Löschen» von den übrigen Aktionen ab', () => {
		expect(render('danger-ghost')).toContain('md:ml-4');
		expect(render('secondary')).not.toContain('md:ml-4');
	});

	it('steht ausserhalb des Seitenkopfs wie bisher', () => {
		expect(render('primary', false)).not.toContain('order-first');
		expect(render('danger-ghost', false)).not.toContain('md:ml-4');
	});
});
