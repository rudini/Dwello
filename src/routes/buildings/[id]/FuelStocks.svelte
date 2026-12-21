<script lang="ts">
	import { stayOnPage } from '$lib/ui/dialog-submit';
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import { enhance } from '$app/forms';
	import Alert from '$lib/ui/Alert.svelte';
	import Button from '$lib/ui/Button.svelte';
	import MoneyInput from '$lib/ui/MoneyInput.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import Select from '$lib/ui/Select.svelte';
	import MoreHelp from '$lib/ui/MoreHelp.svelte';
	import { splitHelp } from '$lib/ui/field';
	import DateInput from '$lib/ui/DateInput.svelte';
	import { fuelStockIntro, type AccountingPeriodType } from '$lib/accounting-period';
	import { formatDate } from '$lib/utils/format';
	import type { PageData } from './$types';

	type FuelStock = NonNullable<PageData['fuelStocks']>[number];
	import FuelStockList from './FuelStockList.svelte';

	// Heating oil or pellets in the tank (Tankbestand): statements take the consumption, not the purchases
	let {
		stocks,
		period,
		stockPeriods,
		categories,
		errors = {},
		saved = false,
		deleteError
	}: {
		stocks: FuelStock[] | null; // null: could not be loaded
		period: AccountingPeriodType; // #1098: the building's own, its last day is the Stichtag
		stockPeriods: { ended: { start: string; end: string }; next: { start: string; end: string } }; // #1103, from the backend
		categories: { id: string; name: string }[] | null; // null: could not be loaded
		errors?: Record<string, string>;
		saved?: boolean;
		deleteError?: string;
	} = $props();

	// one tank per building: new readings go to the category of the earlier ones
	const choice = $derived(categories ?? []);
	const category = $derived(stocks?.at(-1)?.categoryId ?? choice[0]?.id ?? '');

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data

	const intro = $derived(splitHelp(fuelStockIntro(period, stockPeriods), 3));
</script>

<Panel title={m.buildings_fuel_title()} testid="fuel-stocks">
	<!-- #1627: up to what to enter and when; how to value the stock behind «Mehr dazu», named in its title (Fachreview 1627-1 V-6) -->
	<div class="flex flex-col gap-2 text-ink-muted" data-testid="fuel-stocks-intro">
		<p data-testid="fuel-stocks-intro-first">{intro[0]}</p>
		<MoreHelp label={m.buildings_fuel_more()} testid="fuel-stocks-intro-more">
			<p>{intro[1]}</p>
		</MoreHelp>
	</div>

	{#if stocks === null}
		<Alert tone="critical" title={m.buildings_not_loaded()} testid="fuel-stock-load-error">
			<p>{m.buildings_fuel_load_failed()}</p>
		</Alert>
	{:else if stocks.length}
		<FuelStockList {stocks} {deleteError} />
	{/if}

	{#if !viewer()}
		<form method="POST" action="?/addFuelStock" use:enhance={stayOnPage} class="flex flex-col gap-4">
			<div class="grid gap-4 sm:grid-cols-2">
				<DateInput
					id="fuelStockDate"
					name="readingDate"
					label={m.buildings_fuel_date()}
					error={errors.readingDate}
					example={formatDate(stockPeriods.ended.end)}
					testid="fuel-stock-date-input"
				/>
				<MoneyInput
					id="fuelStockAmount"
					name="amount"
					label={m.buildings_fuel_amount()}
					example="2650.00"
					error={errors.amount}
					testid="fuel-stock-amount-input"
				/>
			</div>
			{#if categories === null}
				<Alert tone="critical" title={m.buildings_not_loaded()} testid="fuel-stock-categories-error">
					<p>{m.buildings_categories_load_failed()}</p>
				</Alert>
			{:else if categories.length === 0}
				<Alert tone="caution" title={m.buildings_no_category()} testid="fuel-stock-no-category">
					<p>
						{m.buildings_no_category_text()}
						<a
							href="/config/categories"
							class="inline-flex min-h-12 items-center font-semibold text-accent underline underline-offset-4"
							data-testid="fuel-stock-categories-link">{m.buildings_view_categories()}</a
						>
					</p>
				</Alert>
			{/if}
			<Select
				id="fuelStockCategory"
				name="categoryId"
				label={m.buildings_category()}
				help={m.buildings_fuel_category_help()}
				options={choice.map((c) => ({ value: c.id, label: c.name }))}
				value={category}
				testid="fuel-stock-category-select"
			/>
			{#if errors.form}
				<Alert tone="critical" title={m.buildings_not_saved()} testid="fuel-stock-error">
					<p>{errors.form}</p>
				</Alert>
			{/if}
			<p role="status" class="text-ink" data-testid="fuel-stock-status">
				{saved ? m.buildings_fuel_saved() : ''}
			</p>
			<div>
				<Button type="submit" icon="add" testid="fuel-stock-save-button"
					>{m.buildings_fuel_save()}</Button
				>
			</div>
		</form>
	{/if}
</Panel>
