<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { setContext, tick, type Snippet } from 'svelte';
	import type { HTMLFormAttributes } from 'svelte/elements';
	import { applyFilterChoice, showAppliedFilter } from '$lib/utils/list-filter';
	import Button from './Button.svelte';
	import { helpBelowKey } from './field';

	// The search and filters of a list, the same on every list (#1622): labels on one line, the help of a field below
	// it, the buttons in a row after the fields. A plain GET form: the address keeps the filters. With a search field the
	// filters beside it fold behind «Filter» below the wide layout (the phone) and apply on change (#662)
	let {
		chosen = [],
		searchField,
		moreFilters,
		buttons,
		...form
	}: {
		chosen?: (string | null)[]; // what the filters beside the search are set to: while one is, they stay open
		searchField?: Snippet; // the list's search field
		moreFilters?: Snippet;
		buttons?: Snippet; // «Suchen», «Filter zurücksetzen»
	} & Omit<HTMLFormAttributes, 'class' | 'role' | 'method' | 'children'> = $props();

	setContext(helpBelowKey, true);

	const set = $derived(chosen.some(Boolean));
	let opened = $state(false);
	// filters shown once stay: emptying the last one must not fold away the field that has the focus
	$effect.pre(() => {
		if (set) opened = true;
	});
	const shown = $derived(opened || set || !searchField);

	let more = $state<HTMLElement>();
	async function toggle() {
		opened = !opened;
		await tick();
		if (opened) more?.querySelector<HTMLElement>('select, input')?.focus();
	}

	let element = $state<HTMLFormElement>();
	// `searchField` does not change while the bar is shown
	// svelte-ignore state_referenced_locally
	if (searchField) showAppliedFilter(() => element);
</script>

<!-- @container: the layout follows the width of the page's column, not the window's (#658) -->
<div class="@container">
	<form
		bind:this={element}
		method="GET"
		role={searchField ? 'search' : undefined}
		aria-label={searchField ? m.list_search_label() : undefined}
		onchange={searchField ? applyFilterChoice : undefined}
		{...form}
		class="grid items-start gap-4 rounded-panel border border-line bg-surface p-6 @2xl:grid-cols-2 @5xl:grid-cols-4"
	>
		{#if searchField}<div class="@2xl:col-span-2">{@render searchField()}</div>{/if}
		<div
			bind:this={more}
			class={shown ? 'contents' : 'hidden @2xl:contents'}
			data-testid="filter-bar-more"
		>
			{@render moreFilters?.()}
		</div>
		{#if buttons || searchField}
			<div class="col-span-full flex flex-wrap gap-4">
				{@render buttons?.()}
				{#if searchField && moreFilters && !set}
					<!-- hidden where the wide layout shows every filter -->
					<div class="@2xl:hidden">
						<Button icon="sliders" expanded={opened} onclick={toggle} testid="filter-bar-toggle">
							{m.list_filters_toggle()}
						</Button>
					</div>
				{/if}
			</div>
		{/if}
	</form>
</div>
