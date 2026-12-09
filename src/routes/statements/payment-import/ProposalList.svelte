<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import ProposalRow from './ProposalRow.svelte';

	// The payments Dwello proposes to take over; without any, whether credits below wait for a choice (fach-review
	// 1517-2 V-13)
	let { review }: { review: PaymentImportReview } = $props();
</script>

{#if review.proposals.length}
	<ul class="flex flex-col gap-4">
		{#each review.proposals as proposal (proposal.bankRef ?? `${proposal.statementId}-${proposal.bookingDate}-${proposal.amount}`)}
			<ProposalRow {proposal} />
		{/each}
	</ul>
{:else}
	<p class="text-ink" data-testid="payment-import-empty">
		{review.unassigned.length ? m.statements_import_empty() : m.statements_import_empty_none()}
	</p>
{/if}
