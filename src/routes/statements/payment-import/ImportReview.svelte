<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import Button from '$lib/ui/Button.svelte';
	import ProposalRow from './ProposalRow.svelte';
	import { formatCurrency, formatDate } from '$lib/utils/format';

	// What «Bankauszug lesen» found (#1516): the payments to take over, the credits not assigned, those taken over before
	let {
		review,
		busy,
		heading = $bindable()
	}: { review: PaymentImportReview; busy: boolean; heading?: HTMLElement } = $props();

	const money = (amount: string) => formatCurrency(Number(amount));
</script>

<section
	class="flex flex-col gap-4"
	aria-labelledby="payment-import-review-title"
	data-testid="payment-import-review"
>
	<h2
		id="payment-import-review-title"
		class="text-xl font-bold text-ink"
		tabindex="-1"
		bind:this={heading}
	>
		{m.statements_import_review_title()}
	</h2>
	{#if review.proposals.length}
		<ul class="flex flex-col gap-4">
			{#each review.proposals as proposal (proposal.bankRef ?? `${proposal.statementId}-${proposal.bookingDate}-${proposal.amount}`)}
				<ProposalRow {proposal} />
			{/each}
		</ul>
	{:else}
		<p class="text-ink" data-testid="payment-import-empty">{m.statements_import_empty()}</p>
	{/if}

	{#if review.unassigned}
		<div class="flex flex-col gap-2">
			<p class="font-semibold text-ink" data-testid="payment-import-unassigned">
				{review.unassigned === 1
					? m.statements_import_unmatched_one()
					: m.statements_import_unmatched_many({ count: review.unassigned })}
			</p>
			<p class="text-ink-muted">{m.statements_import_unmatched_help()}</p>
			{#if review.batch}
				<p class="text-ink-muted" data-testid="payment-import-batch">
					{m.statements_import_batch_help()}
				</p>
			{/if}
		</div>
	{/if}

	{#if review.imported.length}
		<div class="flex flex-col gap-2">
			<h3 class="font-semibold text-ink">{m.statements_import_done_title()}</h3>
			<p class="text-ink-muted">{m.statements_import_done_help()}</p>
			<ul class="flex flex-col gap-2">
				{#each review.imported as done, index (index)}
					<li class="text-ink" data-testid="payment-import-imported">
						{m.statements_import_done_row({
							amount: money(done.amount),
							date: formatDate(done.bookingDate),
							tenant: done.tenant,
							number: done.statementNumber
						})}
					</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if review.proposals.length}
		<div>
			<Button
				type="submit"
				variant="primary"
				formaction="?/confirm"
				{busy}
				testid="payment-import-confirm-button"
			>
				{m.statements_import_confirm()}
			</Button>
		</div>
	{/if}
</section>
