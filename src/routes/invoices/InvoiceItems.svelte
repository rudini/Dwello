<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { InvoiceWithDetails } from '$lib/types';
	import { readOnly } from '$lib/ui/read-only';
	import { row } from '$lib/ui/ResultList.svelte';
	import InvoiceRow from './InvoiceRow.svelte';

	// The rows of the list; with the filter «Abrechnungsperiode» by allocability, the allocable ones being those a
	// statement of the period takes (#454, Fachreview 454-1 E-1)
	let { invoices, grouped }: { invoices: InvoiceWithDetails[]; grouped: boolean } = $props();

	const groups = $derived(
		[
			{
				key: 'allocable',
				title: m.invoices_group_allocable(),
				list: invoices.filter((i) => i.isValidUtilityCost)
			},
			{
				key: 'not-allocable',
				title: m.invoices_group_not_allocable(),
				list: invoices.filter((i) => !i.isValidUtilityCost)
			}
		].filter((group) => group.list.length)
	);

	const viewer = readOnly();
</script>

<!-- #1626: what the columns hold, where the rows stand side by side; each row names its own parts for a screen reader -->
<li
	aria-hidden="true"
	class="hidden items-center gap-x-4 px-4 py-2 font-semibold text-ink-muted @4xl:flex"
	data-testid="invoice-column-heads"
>
	<span class={row.name}>{m.invoices_billing_entity()}</span>
	<span class={row.contextLine}>{m.buildings_category()}</span>
	<span class={row.amount}>{m.invoices_amount()}</span>
	<span class={row.status}>{m.users_col_state()}</span>
	{#if !viewer()}<span class="{row.action} @4xl:w-40"></span>{/if}
</li>

{#if grouped}
	{#each groups as group (group.key)}
		<li data-testid="invoice-group-{group.key}">
			<h3 class="p-4 font-semibold text-ink" data-testid="invoice-group-title">{group.title}</h3>
			<ul class="divide-y divide-line border-t border-line">
				{#each group.list as invoice (invoice.id)}
					<InvoiceRow {invoice} />
				{/each}
			</ul>
		</li>
	{/each}
{:else}
	{#each invoices as invoice (invoice.id)}
		<InvoiceRow {invoice} />
	{/each}
{/if}
