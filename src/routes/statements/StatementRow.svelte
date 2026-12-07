<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import type { StatementWithDetails } from '$lib/types';
	import {
		balanceLabel,
		partPaid,
		statementIcons,
		statusLabels,
		statusTones
	} from '$lib/statement';
	import Badge from '$lib/ui/Badge.svelte';
	import Button from '$lib/ui/Button.svelte';
	import { formatCurrency, formatDate } from '$lib/utils/format';

	// One statement: the whole row opens it, named by tenant and number; PDF and payment stay buttons of their own
	let {
		statement,
		onmarkpaid
	}: { statement: StatementWithDetails; onmarkpaid: (statement: StatementWithDetails) => void } =
		$props();

	const name = $derived(
		m.statements_row_name({ number: statement.statementNumber, tenant: statement.tenantName })
	);
	const open = $derived(statement.status === 'sent' || statement.status === 'overdue');
	const nextReminder = $derived(statement.reminderWaitsUntil);

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<!-- Stacked while the column is narrower than 56rem (#658); side by side only where all columns fit, the actions never shrink -->
<li
	class="relative flex flex-col gap-2 p-4 hover:bg-sunken @4xl:flex-row @4xl:items-center @4xl:gap-4"
	data-testid="statement-row-{statement.id}"
>
	<div class="flex min-w-0 flex-col gap-2 break-words @4xl:flex-1">
		<a
			href="/statements/{statement.id}"
			class="flex flex-col after:absolute after:inset-0"
			data-testid="statement-view-link"
		>
			<span class="font-semibold text-accent underline underline-offset-4"
				>{statement.tenantName}</span
			>
			<span class="text-ink-muted">{statement.statementNumber}</span>
		</a>
		<p class="flex flex-col text-ink">
			<span
				>{statement.buildingName}, {m.buildings_apartment_number({
					number: statement.apartmentUnit
				})}</span
			>
			<span class="text-ink-muted"
				>{formatDate(statement.rentalStart)} – {formatDate(statement.rentalEnd)}, {m.statements_rental_days(
					{ days: statement.rentalDays }
				)}</span
			>
		</p>
	</div>
	<p
		class="flex gap-2 tabular-nums @4xl:w-40 @4xl:shrink-0 @4xl:flex-col @4xl:gap-0 @4xl:text-right"
	>
		<span class="text-ink-muted">{balanceLabel(statement.balance)}</span>
		<span class="font-semibold text-ink">{formatCurrency(Math.abs(statement.balance))}</span>
		{#if partPaid(statement)}
			<!-- #959: after a part payment, what is paid and what is still open -->
			<span class="text-ink-muted" data-testid="statement-row-part-paid">{partPaid(statement)}</span
			>
		{/if}
	</p>
	<div class="flex flex-col items-start gap-1 @4xl:w-40 @4xl:shrink-0">
		<Badge
			tone={statusTones[statement.status]}
			icon={statementIcons[statement.status]}
			label={statusLabels[statement.status]}
		/>
		{#if statement.status === 'overdue' && statement.lastReminderDate}
			<span class="text-ink-muted"
				>{m.statements_reminded_on({ date: formatDate(statement.lastReminderDate) })}</span
			>
		{/if}
		{#if statement.reminderToPost}
			<span class="text-ink-muted" data-testid="statement-reminder-to-send"
				>{m.statements_reminder_to_send()}</span
			>
		{/if}
		{#if statement.status === 'overdue' && nextReminder}
			<span class="text-ink-muted"
				>{m.statements_next_reminder_on({ date: formatDate(nextReminder) })}</span
			>
		{/if}
	</div>
	<!-- Above the row link, so these stay their own buttons -->
	<div class="relative flex flex-wrap gap-2 @4xl:w-64 @4xl:shrink-0 @4xl:flex-col @4xl:items-end">
		{#if statement.pdfGeneratedAt}
			<Button
				href="/api/statements/{statement.id}/pdf"
				reload
				variant="ghost"
				icon="document-download"
				ariaLabel={m.statements_pdf_download_of({ name })}
				testid="statement-pdf-link">PDF</Button
			>
		{:else}
			<!-- A new draft has no PDF until «PDF erstellen» on its detail page (#253) -->
			<a
				href="/statements/{statement.id}"
				class="inline-flex min-h-12 items-center text-accent underline underline-offset-4 hover:text-accent-strong"
				aria-label={m.statements_pdf_missing_of({ name })}
				data-testid="statement-pdf-missing">{m.statements_pdf_missing()}</a
			>
		{/if}
		{#if open && !viewer()}
			<!-- An action with a verb and a border, so it does not read like the status badge "Bezahlt" -->
			<Button
				icon="success"
				onclick={() => onmarkpaid(statement)}
				ariaLabel={m.statements_mark_paid_of({ name })}
				testid="statement-row-mark-paid">{m.statements_mark_paid()}</Button
			>
		{/if}
	</div>
</li>
