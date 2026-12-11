<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';
	import FilterBar from '$lib/ui/FilterBar.svelte';
	import Field from '$lib/ui/Field.svelte';
	import { controlClass } from '$lib/ui/field';

	// Search and status as a plain GET form: the address keeps them, and a choice made while loading counts
	let {
		filters,
		reset
	}: {
		filters: { search: string; status: string };
		reset: boolean; // offer «Filter zurücksetzen»: the address has a filter and the list is not empty (#682)
	} = $props();

	// Aktiv: with a running rental contract; künftig: only a future one; ehemalig: all contracts ended (glossary "Mieter")
	const statuses = [
		{ value: 'active', label: m.tenants_active_filter() },
		{ value: 'future', label: m.tenants_future_filter() },
		{ value: 'inactive', label: m.tenants_former_filter() }
	];
</script>

<FilterBar action="/tenants" chosen={[filters.status]}>
	{#snippet searchField()}
		<Field id="search" label={m.buildings_search()} help={m.tenants_search_help()}>
			{#snippet children(control)}
				<input
					id={control.id}
					name="search"
					type="search"
					value={filters.search}
					aria-describedby={control.describedBy}
					class={controlClass(false)}
					data-testid="tenants-search-input"
				/>
			{/snippet}
		</Field>
	{/snippet}
	{#snippet moreFilters()}
		<Field id="status" label={m.nav_tenants()}>
			{#snippet children(control)}
				<select
					id={control.id}
					name="status"
					class={controlClass(false)}
					data-testid="tenants-status-filter"
				>
					<option value="" selected={!filters.status}>{m.tenants_all()}</option>
					{#each statuses as status (status.value)}
						<option value={status.value} selected={status.value === filters.status}
							>{status.label}</option
						>
					{/each}
				</select>
			{/snippet}
		</Field>
	{/snippet}
	{#snippet buttons()}
		<Button type="submit" icon="search" testid="tenants-search-submit"
			>{m.buildings_search_submit()}</Button
		>
		{#if reset}<Button variant="ghost" href="/tenants">{m.buildings_reset_filters()}</Button>{/if}
	{/snippet}
</FilterBar>
