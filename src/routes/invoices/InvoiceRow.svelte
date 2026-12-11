<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import type { InvoiceWithDetails } from '$lib/types';
	import type { Tone } from '$lib/ui/tone';
	import Badge from '$lib/ui/Badge.svelte';
	import Button from '$lib/ui/Button.svelte';
	import { row } from '$lib/ui/ResultList.svelte';
	import { formatCurrency, formatDate } from '$lib/utils/format';

	// One invoice: the whole row opens it, named by its supplier; "Bearbeiten" stays a button of its own
	let { invoice }: { invoice: InvoiceWithDetails } = $props();

	const statusBadges = {
		'auto-categorized': { tone: 'info', label: m.invoices_status_auto() },
		manual: { tone: 'neutral', label: m.invoices_status_manual() },
		pending: { tone: 'caution', label: m.invoices_status_pending() }
	} as const satisfies Record<
		InvoiceWithDetails['categorizationStatus'],
		{ tone: Tone; label: string }
	>;
	const status = $derived(statusBadges[invoice.categorizationStatus]);

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<!-- #1626: on the phone the amount beside the name, then the category, then the badges with "Bearbeiten" beside them -->
<li class={row.item} data-testid="invoice-row-{invoice.id}">
	<a
		href="/invoices/{invoice.id}"
		class="{row.name} after:absolute after:inset-0"
		data-testid="invoice-view-button"
	>
		<span class="font-semibold text-accent underline underline-offset-4"
			>{invoice.billingEntity}</span
		>
		<span class="truncate text-ink">{invoice.description}</span>
		<span class="text-ink-muted">{invoice.buildingName}, {formatDate(invoice.invoiceDate)}</span>
	</a>
	<p class={row.contextLine}>
		<span class="sr-only">{m.invoices_category_label()}</span>
		{#if invoice.category}
			<span data-testid="invoice-category">{invoice.category.name}</span>
		{:else}
			<span class="text-ink-muted">{m.invoices_no_category()}</span>
		{/if}
	</p>
	<p class="{row.amount} font-semibold text-ink">
		<span data-testid="invoice-amount">{formatCurrency(invoice.amount)}</span>
		<!-- a Leistungszeitraum beyond the Abrechnungsperiode counts with its days in it (Fachreview 454-1 V-11) -->
		{#if invoice.inPeriodAmount !== undefined && invoice.inPeriodAmount !== invoice.amount}
			<span class="block font-normal text-ink-muted" data-testid="invoice-in-period"
				>{m.invoices_in_period({ amount: formatCurrency(invoice.inPeriodAmount) })}</span
			>
		{/if}
	</p>
	<div class={row.status}>
		<Badge
			tone={invoice.isValidUtilityCost ? 'positive' : 'neutral'}
			label={invoice.isValidUtilityCost ? m.glossary_allocable_term() : m.invoices_not_allocable()}
			testid="invoice-list-utility-cost"
		/>
		<Badge tone={status.tone} label={status.label} testid="invoice-status" />
	</div>
	<!-- Above the row link, so it stays a button of its own -->
	{#if !viewer()}
		<div class="{row.action} @4xl:w-40">
			<Button
				href="/invoices/{invoice.id}/edit"
				variant="ghost"
				icon="edit"
				ariaLabel={m.invoices_edit_aria({ name: invoice.billingEntity })}
				testid="invoice-edit-button">{m.buildings_edit()}</Button
			>
		</div>
	{/if}
</li>
