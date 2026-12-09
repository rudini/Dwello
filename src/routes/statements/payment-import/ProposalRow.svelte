<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import { formatCurrency, formatDate } from '$lib/utils/format';
	import Select from '$lib/ui/Select.svelte';
	import CreditDetails from './CreditDetails.svelte';

	// A payment «Zahlungen übernehmen» records (#1516): whose, which statement, how much and on which day; a part payment
	// with the rest that stays open, one booked before the Abrechnungsdatum says so; one found by amount and name (#1517)
	// names payer and message to check (fach-review 1517-1 V-5)
	let {
		proposal,
		index,
		choices,
		choose
	}: {
		proposal: PaymentImportReview['proposals'][number];
		index: number;
		choices: Record<string, string>;
		choose: (key: string, value: string) => void;
	} = $props();

	const money = (amount: string) => formatCurrency(Number(amount));
	const paid = $derived({ amount: money(proposal.amount), date: formatDate(proposal.bookingDate) });
	const period = $derived(
		`${formatDate(proposal.periodStart)} – ${formatDate(proposal.periodEnd)}`
	);
</script>

<li
	class="flex flex-col gap-1 rounded-control border border-line bg-surface p-4"
	data-testid="payment-import-proposal"
>
	<span class="font-semibold text-ink">{proposal.tenant}</span>
	<span class="text-ink-muted">
		{m.statements_import_row_statement({
			number: proposal.statementNumber,
			period,
			apartment: proposal.apartment ?? ''
		})}
	</span>
	<span class="text-ink">
		{proposal.rest === '0.00'
			? m.statements_import_row_payment(paid)
			: m.statements_import_row_part({ ...paid, rest: money(proposal.rest) })}
	</span>
	<CreditDetails payer={proposal.payer} text={proposal.text} byName={proposal.byName} />
	{#if proposal.early}
		<span class="text-ink">
			{m.statements_import_row_early({ date: formatDate(proposal.statementDate!) })}
		</span>
	{/if}
	{#if proposal.bankRef}
		<Select
			id={`payment-import-proposal-${index}`}
			name={`choice:${proposal.bankRef}`}
			label={m.statements_import_proposal_label()}
			help={m.statements_import_proposal_help()}
			value={choices[proposal.bankRef] ?? 'take'}
			onchange={(value) => choose(proposal.bankRef!, value)}
			required={false}
			options={[
				{ value: 'take', label: m.statements_import_proposal_take() },
				{ value: 'later', label: m.statements_import_assign_later() }
			]}
			testid="payment-import-proposal-choice"
		/>
	{/if}
</li>
