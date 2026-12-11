<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';
	import FilterBar from '$lib/ui/FilterBar.svelte';
	import EarlySelect from '$lib/ui/EarlySelect.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';

	// Search and building filter as a plain GET form: works before the page is hydrated, keeps the status
	let {
		search,
		building,
		status,
		contract = '',
		periodStart = '',
		periodEnd = '',
		reset = '',
		buildings
	}: {
		search: string;
		building: string;
		status: string;
		contract?: string;
		periodStart?: string;
		periodEnd?: string;
		/** where «Filter zurücksetzen» leads, none while it would change nothing (#673) or the list is empty (#682) */
		reset?: string;
		buildings: { id: string; name: string }[];
	} = $props();

	// Bound, so what is typed before hydration is kept; EarlySelect keeps an early building choice
	let term = $derived(search);
</script>

<!-- #733 (Helga P-1): one group for a confirmation (#1113), so it leaves «Suchen» clear while a field has the focus -->
<!-- #673 (Marco P-5): a contract's statements are all of one building -->
{#snippet buildingFilter()}
	<EarlySelect
		id="building"
		name="building"
		label={m.apartments_building()}
		placeholder={m.apartments_all_buildings()}
		required={false}
		options={buildings.map((b) => ({ value: b.id, label: b.name }))}
		value={building}
		testid="statement-building-filter"
	/>
{/snippet}

<FilterBar
	action="/statements"
	chosen={[building]}
	moreFilters={contract ? undefined : buildingFilter}
	data-testid="statement-search-form"
	data-focus-row
>
	{#snippet searchField()}
		{#if status}<input type="hidden" name="status" value={status} />{/if}
		{#if contract}<input type="hidden" name="contract" value={contract} />{/if}
		{#if periodStart}<input type="hidden" name="periodStart" value={periodStart} />{/if}
		{#if periodEnd}<input type="hidden" name="periodEnd" value={periodEnd} />{/if}
		<TextInput
			id="search"
			name="search"
			label={m.buildings_search()}
			help={m.statements_search_help()}
			required={false}
			bind:value={term}
			testid="statement-search-input"
		/>
	{/snippet}
	{#snippet buttons()}
		<Button type="submit" icon="search" testid="statement-search-submit"
			>{m.buildings_search_submit()}</Button
		>
		{#if reset}
			<Button href={reset} variant="ghost" icon="close" testid="statement-filter-reset"
				>{m.buildings_reset_filters()}</Button
			>
		{/if}
	{/snippet}
</FilterBar>
