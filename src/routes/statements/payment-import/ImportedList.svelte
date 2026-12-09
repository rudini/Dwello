<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import { formatCurrency, formatDate } from '$lib/utils/format';

	// The credits of the bank statement taken over before (#1516)
	let { imported }: { imported: PaymentImportReview['imported'] } = $props();
</script>

{#if imported.length}
	<div class="flex flex-col gap-2">
		<h3 class="font-semibold text-ink">{m.statements_import_done_title()}</h3>
		<p class="text-ink-muted">{m.statements_import_done_help()}</p>
		<ul class="flex flex-col gap-2">
			{#each imported as done, index (index)}
				<li class="text-ink" data-testid="payment-import-imported">
					{m.statements_import_done_row({
						amount: formatCurrency(Number(done.amount)),
						date: formatDate(done.bookingDate),
						tenant: done.tenant,
						number: done.statementNumber
					})}
				</li>
			{/each}
		</ul>
	</div>
{/if}
