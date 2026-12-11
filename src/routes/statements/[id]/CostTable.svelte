<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { StatementWithDetails } from '$lib/types';
	import { balanceLabel, withPositionKeys } from '$lib/statement';
	import Icon from '$lib/ui/Icon.svelte';
	import Table from '$lib/ui/Table.svelte';
	import { formatCurrency } from '$lib/utils/format';
	import { getLocale } from '$lib/paraglide/runtime';
	import LineInvoices from './LineInvoices.svelte';

	// The costs line by line, then the Verwaltungspauschale, the Akonto and what remains: the Saldo
	// stacked: the lines one below the other at every width, for a page too narrow for the table (the edit page, #691)
	let { statement, stacked = false }: { statement: StatementWithDetails; stacked?: boolean } =
		$props();
	// the cards where its region is narrower than the dense table needs (56rem, #1624), else the table: by the region's
	// width, not the window's (#658); stacked keeps the cards
	const shown = $derived(
		stacked ? { list: '', table: 'hidden' } : { list: '@4xl:hidden', table: 'hidden @4xl:block' }
	);

	// keyed so that a recalculation updates each position instead of replacing it (#1366: WebKit moved the page)
	const keyed = $derived(withPositionKeys(statement.lineItems));

	const subtotal = $derived(statement.lineItems.reduce((sum, item) => sum + item.tenantShare, 0));
	// The Saldo goes to 5 Rappen. As in the PDF: the amount before, its rounding seen from the amount shown (a refund
	// that grows gets +), the Saldo; only a real rounding (under 5 Rappen)
	const cents = (amount: number) => Math.round(amount * 100) / 100;
	// a berichtigte Abrechnung also offsets what was paid on the statements it replaced (#120); a refund paid counts negative
	const offsets = $derived(statement.offsetWith ?? []);
	const offset = $derived(cents(offsets.reduce((sum, o) => sum + o.amount, 0)));
	// what was paid, without a Saldo the next statement counts as its Übertrag: that one is «Bereits verrechnet» (#448)
	const prior = $derived(cents((statement.priorPayments ?? 0) - offset));
	const carry = $derived(statement.carriedFrom?.balance ?? 0);
	const priorLabel = (numbers: string) =>
		prior > 0 ? m.statements_prior_paid({ numbers }) : m.statements_prior_refunded({ numbers });
	const unrounded = $derived(
		cents(statement.totalCosts - statement.totalAdvancePayments - prior - offset + carry)
	);
	const rounding = $derived(
		Math.abs(statement.balance - unrounded) < 0.05
			? cents(Math.abs(statement.balance) - Math.abs(unrounded))
			: 0
	);
	// «+ CHF 0.02» for an amount that adds, «− CHF 0.02» for one that subtracts
	const signed = (adds: boolean, amount: number) =>
		`${adds ? '+' : '−'} ${formatCurrency(Math.abs(amount))}`;
	// between the Akonto and the Saldo: what was already paid, the amount before rounding and the rounding
	const adjustments = $derived([
		...(prior
			? [
					{
						testid: 'statement-prior-payments',
						label: priorLabel(
							new Intl.ListFormat(getLocale(), { type: 'conjunction' }).format(
								statement.priorPaidOn ?? []
							)
						),
						value: signed(prior < 0, prior)
					}
				]
			: []),
		...(offset
			? [
					{
						testid: 'statement-offset',
						label: m.statements_offset_with({ numbers: offsets.map((o) => o.statementNumber).join(', ') }),
						value: signed(offset < 0, offset)
					}
				]
			: []),
		// #448: the Übertrag from the previous statement of the Mietvertrag; a Nachzahlung adds, a refund subtracts
		...(statement.carriedFrom
			? [
					{
						testid: 'statement-carry-over',
						label: m.statements_carry_over({ number: statement.carriedFrom.statementNumber }),
						value: signed(carry > 0, carry)
					}
				]
			: []),
		...(rounding
			? [
					{
						testid: 'statement-rounding',
						label: m.statements_before_rounding({ balance: balanceLabel(unrounded) }),
						value: formatCurrency(Math.abs(unrounded))
					},
					{
						testid: 'statement-rounding',
						label: m.statements_rounding(),
						value: signed(rounding > 0, rounding)
					}
				]
			: [])
	]);
	// Wohnungsanteil and Zeitanteil as the PDF shows them: the Zeitanteil as days where it is one (#104)
	type Item = StatementWithDetails['lineItems'][number];
	const apartmentShare = (item: Item) =>
		item.apartmentShare == null ? '–' : formatCurrency(item.apartmentShare);
	const percent = (share: number) => `${(Math.round(share * 10000) / 100).toFixed(2)} %`;
	// as the PDF: the days rented of the period where the share is exactly that (a tenant over the whole period)
	const periodDays = $derived(
		Math.round((Date.parse(statement.periodEnd) - Date.parse(statement.periodStart)) / 86_400_000) + 1
	);
	const rentedShare = (item: Item) =>
		!item.byProfile &&
		!item.invoices.some((invoice) => invoice.part) &&
		Math.abs(item.periodShare! - statement.rentalDays / periodDays) < 0.00005;
	const timeShare = (item: Item) => {
		if (item.shareDays) return m.statements_share_days(item.shareDays);
		// invoices summing to zero have no share of the building's costs (#237)
		if (item.periodShare == null || (item.totalAmount === 0 && item.invoices.some((invoice) => invoice.part))) return '–';
		if (rentedShare(item))
			return m.statements_share_days({ days: statement.rentalDays, total: periodDays });
		return item.byProfile
			? // its cell may wrap, but not between the number and its percent sign
				m.statements_time_share_profile({ percent: percent(item.periodShare).replace(' ', '\u00a0') })
			: percent(item.periodShare);
	};
	const columns = [
		// #1624: the Verteilschlüssel stands under its Kategorie, so the table fits a 1440 px window
		{ label: `${m.buildings_category()}, ${m.glossary_key_term()}` },
		{ label: m.statements_building_costs(), numeric: true },
		{ label: m.statements_apartment_share(), numeric: true },
		{ label: m.statements_time_share(), numeric: true },
		{ label: m.statements_share(), numeric: true },
		{ label: m.invoices_amount(), numeric: true }
	];
</script>

{#if statement.lineItems.length === 0}
	<p class="text-ink-muted">{m.statements_no_lines()}</p>
{:else}
	<!-- A narrow region (and stacked pages at every width) gets the lines one below the other, every amount in view -->
	<div class="@container">
		<ul class="flex flex-col gap-4 {shown.list}" aria-label={m.statements_lines()}>
			{#each keyed as { item, key } (key)}
				<li class="rounded-panel border border-line p-4" data-testid="statement-line-card">
					<dl class="grid grid-cols-2 gap-x-4 gap-y-2 tabular-nums">
						<!-- #1624: the Kategorie is the card's title, over its whole width, so it does not break inside a word;
						     its term is not shown (hidden, not sr-only, which would count as cut off sideways) -->
						<dt hidden>{m.buildings_category()}</dt>
						<dd class="col-span-2 break-words text-lg font-semibold text-ink">
							{item.categoryName}
						</dd>
						<dt class="text-ink-muted">{m.glossary_key_term()}</dt>
						<dd class="hyphens-auto break-words text-right text-ink">
							{item.distributionKeyName}
						</dd>
						<dt class="text-ink-muted">{m.statements_building_costs()}</dt>
						<dd class="text-right text-ink">{formatCurrency(item.totalAmount)}</dd>
						<dt class="text-ink-muted">{m.statements_apartment_share()}</dt>
						<dd class="text-right text-ink">{apartmentShare(item)}</dd>
						<dt class="text-ink-muted">{m.statements_time_share()}</dt>
						<dd class="whitespace-nowrap text-right text-ink">{timeShare(item)}</dd>
						<dt class="text-ink-muted">{m.statements_share()}</dt>
						<dd class="whitespace-nowrap text-right text-ink">{item.percentage.toFixed(2)} %</dd>
						<dt class="text-ink-muted">{m.invoices_amount()}</dt>
						<dd class="text-right font-semibold text-ink">{formatCurrency(item.tenantShare)}</dd>
					</dl>
					<div class="mt-4"><LineInvoices {item} /></div>
				</li>
			{/each}
		</ul>

		<div class={shown.table}>
			<Table caption={m.statements_lines()} captionHidden {columns} dense>
				{#each keyed as { item, key } (key)}
					<tr data-testid="statement-line-item">
						<td>
							<span class="block text-ink">{item.categoryName}</span>
							<span class="block text-ink-muted">{item.distributionKeyName}</span>
						</td>
						<td class="text-right text-ink-muted">{formatCurrency(item.totalAmount)}</td>
						<td class="text-right text-ink-muted">{apartmentShare(item)}</td>
						<!-- «… nach Heizprofil» may wrap; days and a bare percentage stay on one line -->
						<td class="{item.byProfile ? '' : 'whitespace-nowrap'} text-right text-ink-muted"
							>{timeShare(item)}</td
						>
						<td class="whitespace-nowrap text-right text-ink-muted"
							>{item.percentage.toFixed(2)} %</td
						>
						<td class="text-right font-semibold text-ink">{formatCurrency(item.tenantShare)}</td>
					</tr>
					{#if item.invoices.length}
						<tr>
							<!-- #1624: folded, so the amounts of the positions stand close enough to compare -->
							<td colspan={columns.length}>
								<details class="group">
									<summary
										class="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold text-accent underline underline-offset-4 [&::-webkit-details-marker]:hidden"
										data-testid="statement-line-invoices-toggle"
									>
										<!-- the browser's own triangle goes with display: flex; Safari before 18.4 needs it hidden -->
										<span class="transition-transform group-open:rotate-90"
											><Icon name="chevron-right" /></span
										>
										{m.statements_line_invoices({ category: item.categoryName })}
									</summary>
									<LineInvoices {item} />
								</details>
							</td>
						</tr>
					{/if}
				{/each}
			</Table>
		</div>
	</div>
{/if}

<!-- #1624: in a wide region the sums stand under the amounts, each label near its value -->
<div class="@container">
	<dl class="flex flex-col gap-2 tabular-nums @2xl:ml-auto @2xl:max-w-xl">
		{#if statement.heatingProfileName}
			<div class="flex justify-between gap-4" data-testid="statement-heating-profile">
				<dt class="text-ink-muted">{m.glossary_profile_term()}</dt>
				<dd class="text-ink">{statement.heatingProfileName}</dd>
			</div>
		{/if}
		<div class="flex justify-between gap-4">
			<dt class="text-ink-muted">{m.statements_subtotal()}</dt>
			<dd class="text-ink">{formatCurrency(subtotal)}</dd>
		</div>
		<!-- like the PDF: no line without a fee (no Verwaltungspauschale agreed, #89) -->
		{#if Number(statement.managementFee) > 0}
			<div class="flex justify-between gap-4" data-testid="statement-management-fee">
				<dt class="flex flex-col text-ink-muted">
					<span>{m.glossary_fee_term()}</span>
					<!-- as the PDF says it: a share of the tenant's own costs -->
					<span>{m.statements_fee_of_subtotal({ percent: statement.managementFeePercent })}</span>
				</dt>
				<dd class="text-ink">{formatCurrency(statement.managementFee)}</dd>
			</div>
		{/if}
		<div class="flex justify-between gap-4 border-t border-line pt-2 font-semibold">
			<dt class="text-ink" data-testid="statement-total-costs-label">{m.statements_total_costs()}</dt>
			<dd class="text-ink">{formatCurrency(statement.totalCosts)}</dd>
		</div>
		<div class="flex justify-between gap-4">
			<dt class="text-ink-muted">{m.statements_advance_paid()}</dt>
			<dd class="whitespace-nowrap text-ink" data-testid="statement-advance-paid">
				− {formatCurrency(statement.totalAdvancePayments)}
			</dd>
		</div>
		{#each adjustments as row (row.label)}
			<!-- each pair directly in the list: a <dl> holds only groups of <dt> and <dd> -->
			<div class="flex justify-between gap-4" data-testid={row.testid}>
				<!-- the statement number may break: Firefox does not break it at its hyphens, so with the amount beside it the
				     row was wider than a 390 px screen (#424) -->
				<dt class="min-w-0 break-words text-ink-muted">{row.label}</dt>
				<dd class="whitespace-nowrap text-ink">{row.value}</dd>
			</div>
		{/each}
		<div
			class="flex justify-between gap-4 border-t border-line pt-2 text-lg font-bold"
			data-testid="statement-balance"
		>
			<dt class="text-ink">{m.statements_balance({ balance: balanceLabel(statement.balance) })}</dt>
			<dd class="text-ink">{formatCurrency(Math.abs(statement.balance))}</dd>
		</div>
	</dl>
</div>
