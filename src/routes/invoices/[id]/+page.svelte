<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import { goto, invalidateAll } from '$app/navigation';
	import { api } from '$lib/api';
	import { backendMessage } from '$lib/backend-error';
	import { addToast } from '$lib/stores';
	import type { BilledStatement, InvoiceWithDetails } from '$lib/types';
	import Alert from '$lib/ui/Alert.svelte';
	import Badge from '$lib/ui/Badge.svelte';
	import Button from '$lib/ui/Button.svelte';
	import MissedWarning from '../MissedWarning.svelte';
	import Dialog from '$lib/ui/Dialog.svelte';
	import DetailColumns from '$lib/ui/DetailColumns.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import CategorizationPanel from './CategorizationPanel.svelte';
	import InvoiceFacts from './InvoiceFacts.svelte';
	import InvoiceBeleg from './InvoiceBeleg.svelte';
	import DeleteConsequences from './DeleteConsequences.svelte';
	import { reasonCategory, reasonOf } from '../../config/categories/CategoryReason.svelte';

	let {
		data
	}: {
		data: {
			invoice: InvoiceWithDetails;
			billedIn?: { start: string; end: string }[];
			missedIn?: { start: string; end: string }[];
			statements?: BilledStatement[];
			returnTo?: string | null; // opened from the preview's Kostenabstimmung (#1464 follow-up)
			tank?: string; // the category of the building's tank (#1469)
		};
	} = $props();

	const invoice = $derived(data.invoice);
	let showDelete = $state(false);
	let deleting = $state(false);
	let deleteError = $state('');
	let recategorizing = $state(false);
	let recategorizeError = $state('');

	const statusBadge = {
		'auto-categorized': { tone: 'info', label: m.invoices_status_auto_long() },
		manual: { tone: 'neutral', label: m.invoices_status_manual_long() },
		// The KI runs while the invoice is saved: without a category nothing is running any more
		pending: { tone: 'caution', label: m.invoices_status_pending_long() }
	} as const;
	const status = $derived(statusBadge[invoice.categorizationStatus]);

	async function remove() {
		deleting = true;
		deleteError = '';
		const result = await api.delete(`/invoices/${invoice.id}`);
		deleting = false;
		if (result.error) {
			deleteError = m.invoices_delete_failed();
			return;
		}
		addToast('success', m.invoices_deleted({ name: invoice.billingEntity }));
		goto('/invoices');
	}

	async function recategorize() {
		recategorizing = true;
		recategorizeError = '';
		const result = await api.post(`/invoices/${invoice.id}/recategorize`);
		// the message of a code the UI knows, never the server's own text
		if (result.error)
			recategorizeError = backendMessage(
				{ code: result.error.code, params: result.error.params },
				m.backend_unknown_error()
			);
		else await invalidateAll();
		recategorizing = false;
	}

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<svelte:head>
	<title>{invoice.billingEntity} - {m.invoices_record()} - Dwello</title>
</svelte:head>

<div class="flex flex-col gap-8">
	<PageHeader
		title={invoice.billingEntity}
		purpose={invoice.description}
		trail={[
			data.returnTo
				? { href: data.returnTo, label: m.dashboard_create_statements() }
				: { href: '/invoices', label: m.nav_invoices() }
		]}
	>
		{#snippet action()}
			{#if !viewer()}
				<Button
					href="/invoices/{invoice.id}/edit{data.returnTo
						? `?returnTo=${encodeURIComponent(data.returnTo)}`
						: ''}"
					variant="primary"
					icon="edit"
					testid="invoice-edit-button">{m.invoices_edit_title()}</Button
				>
			{/if}
		{/snippet}
	</PageHeader>

	<p><Badge tone={status.tone} label={status.label} /></p>

	{#if data.missedIn?.length}<MissedWarning periods={data.missedIn} {invoice} />{/if}

	<DetailColumns mainFirst>
		{#snippet main()}
			<InvoiceFacts {invoice} statements={data.statements ?? []} tank={data.tank} />
			<CategorizationPanel
				{invoice}
				busy={recategorizing}
				error={recategorizeError}
				onrecategorize={recategorize}
			/>
		{/snippet}
		{#snippet side()}
			<!-- Only where the categorisation names no reason: an own category, or an invoice excluded from its category -->
			{#if !invoice.isValidUtilityCost && !reasonOf(reasonCategory(invoice))}
				<!-- Neutral: not allocable is a correct state, not a warning (#687) -->
				<div
					class="flex flex-col gap-2 rounded-panel bg-sunken p-4"
					data-testid="invoice-legal-note"
				>
					<p class="font-semibold text-ink">{m.invoices_legal_title()}</p>
					<p class="text-ink-muted">{m.invoices_legal_text()}</p>
				</div>
			{/if}
			<InvoiceBeleg {invoice} billed={!!data.billedIn?.length} />
			{#if !viewer()}
				<Panel title={m.invoices_more_actions()}>
					<Button
						variant="danger-ghost"
						icon="delete"
						onclick={() => (showDelete = true)}
						testid="invoice-delete-button">{m.invoices_delete()}</Button
					>
				</Panel>
			{/if}
		{/snippet}
	</DetailColumns>
</div>

<Dialog
	bind:open={showDelete}
	title={m.invoices_delete()}
	confirmLabel={m.invoices_delete()}
	danger
	busy={deleting}
	busyLabel={m.buildings_deleting()}
	confirmTestid="invoice-delete-confirm"
	onconfirm={remove}
	describedby={invoice.keepUntil ? 'invoice-delete-text invoice-delete-retention-note' : undefined}
>
	<!-- after its Aufbewahrungsfrist no statement is to correct (Fachreview 1410-1 V-3) -->
	<DeleteConsequences
		{invoice}
		billedIn={invoice.keepUntil === null ? [] : data.billedIn}
		statements={data.statements}
	/>
	{#if deleteError}
		<Alert tone="critical" title={m.buildings_not_deleted()}><p>{deleteError}</p></Alert>
	{/if}
</Dialog>
