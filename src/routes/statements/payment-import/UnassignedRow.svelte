<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import Select from '$lib/ui/Select.svelte';
	import { formatCurrency, formatDate } from '$lib/utils/format';
	import { reasonText } from './reason-text';

	// A credit Dwello did not assign (#1517): amount, day, payer, message and why; the Liegenschaftsverwalter assigns it
	// to a statement, ignores it, or decides later (fach-review 1517-1)
	let { credit, index }: { credit: PaymentImportReview['unassigned'][number]; index: number } =
		$props();

	const money = (amount: string) => formatCurrency(Number(amount));

	// a statement to record the credit on, or only its open amount for an overpayment (1517-1 V-1)
	type Option = (typeof credit.options)[number];
	const label = ({ kind, tenant, statementNumber: number, rest }: Option) =>
		(kind === 'rest' ? m.statements_import_assign_rest : m.statements_import_assign_statement)({
			tenant,
			number,
			rest: money(rest)
		});
	const options = $derived([
		...credit.options.map((option) => ({ value: option.value, label: label(option) })),
		{ value: 'ignore', label: m.statements_import_assign_ignore() }
	]);
</script>

<li
	class="flex flex-col gap-2 rounded-control border border-line bg-surface p-4"
	data-testid="payment-import-unassigned-credit"
>
	<span class="font-semibold text-ink">
		{m.statements_import_credit_row({
			amount: money(credit.amount),
			date: formatDate(credit.bookingDate)
		})}
	</span>
	{#if credit.payer}
		<span class="text-ink">{m.statements_import_credit_payer({ payer: credit.payer })}</span>
	{/if}
	{#if credit.text}
		<span class="text-ink">{m.statements_import_credit_text({ text: credit.text })}</span>
	{/if}
	<span class="text-ink-muted">{reasonText(credit.reason)}</span>
	<Select
		id={`payment-import-assign-${index}`}
		name={`choice:${credit.key}`}
		label={m.statements_import_assign_label()}
		placeholder={m.statements_import_assign_later()}
		required={false}
		{options}
		testid="payment-import-assignment"
	/>
</li>
