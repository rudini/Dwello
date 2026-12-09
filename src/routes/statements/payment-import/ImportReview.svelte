<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import Button from '$lib/ui/Button.svelte';
	import ProposalList from './ProposalList.svelte';
	import UnassignedList from './UnassignedList.svelte';
	import ImportedList from './ImportedList.svelte';
	import { formatCurrency } from '$lib/utils/format';
	import { paymentsToRecord } from './payment-sum';

	// What «Bankauszug lesen» found (#1516, #1517): the payments to take over, the credits not assigned to assign or ignore,
	// those taken over and ignored before
	let {
		review,
		busy,
		heading = $bindable()
	}: { review: PaymentImportReview; busy: boolean; heading?: HTMLElement } = $props();

	// what is chosen per payment or credit, by its key; a proposal not in it is taken (#1590)
	let choices = $state<Record<string, string>>({});
	const choose = (key: string, value: string) => (choices[key] = value);
	const record = $derived(paymentsToRecord(review, choices));
	const confirm = $derived.by(() => {
		const amount = formatCurrency(record.total);
		if (record.count === 1) return m.statements_import_confirm_one({ amount });
		return record.count
			? m.statements_import_confirm_many({ count: record.count, amount })
			: m.statements_import_confirm();
	});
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
	<ProposalList {review} {choices} {choose} />

	<UnassignedList {review} {choices} {choose} />

	<ImportedList imported={review.imported} />

	{#if review.proposals.length || review.unassigned.length}
		<div>
			<Button
				type="submit"
				variant="primary"
				formaction="?/confirm"
				{busy}
				testid="payment-import-confirm-button"
			>
				{confirm}
			</Button>
		</div>
	{/if}
</section>
