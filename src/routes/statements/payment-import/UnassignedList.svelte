<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import UnassignedRow from './UnassignedRow.svelte';

	// The credits Dwello did not assign, each to assign, ignore or leave for later (#1517)
	let {
		review,
		choices,
		choose
	}: {
		review: PaymentImportReview;
		choices: Record<string, string>;
		choose: (key: string, value: string) => void;
	} = $props();
</script>

{#if review.unassigned.length}
	<div class="flex flex-col gap-2">
		<h3 class="font-semibold text-ink" data-testid="payment-import-unassigned">
			{review.unassigned.length === 1
				? m.statements_import_unmatched_one()
				: m.statements_import_unmatched_many({ count: review.unassigned.length })}
		</h3>
		<p class="text-ink-muted">{m.statements_import_unmatched_help()}</p>
		{#if review.batch}
			<p class="text-ink-muted" data-testid="payment-import-batch">
				{m.statements_import_batch_help()}
			</p>
		{/if}
		<ul class="flex flex-col gap-4">
			{#each review.unassigned as credit, index (credit.key)}
				<UnassignedRow {credit} {index} {choose} choice={choices[credit.key] ?? ''} />
			{/each}
		</ul>
	</div>
{/if}

{#if review.ignored}
	<p class="text-ink-muted" data-testid="payment-import-ignored">
		{review.ignored === 1
			? m.statements_import_ignored_before_one()
			: m.statements_import_ignored_before_many({ count: review.ignored })}
	</p>
{/if}
