<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import { page } from '$app/stores';
	import type { ContractsListData } from '$lib/types';
	import Button from '$lib/ui/Button.svelte';
	import EmptyState from '$lib/ui/EmptyState.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import ResultList from '$lib/ui/ResultList.svelte';
	import ContractFilters from './ContractFilters.svelte';
	import ContractRow from './ContractRow.svelte';

	let { data }: { data: ContractsListData } = $props();

	const filters = $derived({
		search: $page.url.searchParams.get('search') ?? '',
		building: $page.url.searchParams.get('building') ?? '',
		status: $page.url.searchParams.get('status') ?? ''
	});
	const filtered = $derived(Object.values(filters).some(Boolean));

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<svelte:head>
	<title>{m.nav_contracts()} - Dwello</title>
</svelte:head>

<!-- @container: filters and rows switch by the width of the page's column, not the window's (#658) -->
<div class="@container flex flex-col gap-8" data-testid="contracts-page">
	<PageHeader title={m.nav_contracts()} purpose={m.contracts_list_purpose()}>
		{#snippet action()}
			{#if !viewer()}
				<Button href="/contracts/new" variant="primary" icon="contract" testid="contract-new-button"
					>{m.dashboard_add_contract()}</Button
				>
			{/if}
		{/snippet}
	</PageHeader>

	<ContractFilters
		{filters}
		buildings={data.buildings}
		reset={filtered && data.contracts.length > 0}
	/>

	{#if data.contracts.length === 0}
		<div class="rounded-panel border border-line bg-surface">
			{#if filtered}
				<EmptyState
					title={m.contracts_none_found()}
					text={m.contracts_none_found_text()}
					illustration="no-results"
					actionLabel={m.buildings_reset_filters()}
					actionHref="/contracts"
					testid="contracts-empty"
				/>
			{:else}
				<EmptyState
					title={m.contracts_none_yet()}
					text={m.contracts_none_yet_text()}
					illustration="contract"
					actionLabel={viewer() ? undefined : m.dashboard_add_contract()}
					actionHref="/contracts/new"
					testid="contracts-empty"
				/>
			{/if}
		</div>
	{:else}
		<ResultList
			id="contracts-count"
			counts={{
				one: m.contracts_count_one,
				many: m.contracts_count,
				pageOne: m.contracts_count_page_one,
				pageMany: m.contracts_count_page_many
			}}
			shown={data.contracts.length}
			url={$page.url}
			page={data.page}
			pageSize={data.pageSize}
			total={data.total}
		>
			{#each data.contracts as contract (contract.id)}
				<ContractRow {contract} />
			{/each}
		</ResultList>
	{/if}
</div>
