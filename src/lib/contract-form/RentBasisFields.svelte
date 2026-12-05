<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { untrack } from 'svelte';
	import { CPI_BASES, keptMonth, preselectedBase } from './cpi-base';
	import { monthDay, type RentBasisValues } from './rent-basis';
	import { monthName } from './rent-basis-shown';
	import DateInput from '$lib/ui/DateInput.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import Select from '$lib/ui/Select.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';

	// «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524): every value optional, checked by rentBasisErrors
	let {
		values = $bindable(),
		errors
	}: { values: RentBasisValues; errors: Record<string, string> } = $props();

	const bases = CPI_BASES.map((base) => ({
		value: base,
		label: m.contracts_rent_basis_cpi_base_option({ month: monthName(base) })
	}));

	// a new month preselects the base in force then (#1532); one the landlord chose stays (Fachreview 1524-2 V-8)
	let previousMonth = $state(untrack(() => monthDay(values.cpiMonth)));
	function monthLeft() {
		const month = monthDay(values.cpiMonth);
		if (month === previousMonth) return; // an unchanged month keeps the base, also none chosen on purpose
		values.cpiBase = preselectedBase(previousMonth, values.cpiBase, month);
		previousMonth = keptMonth(previousMonth, month);
	}
</script>

<!-- saved with Enter in the month field, which it does not leave: before the form sends (Copilot review of #1538) -->
<svelte:document onsubmitcapture={monthLeft} />

<Panel title={m.contracts_rent_basis_title()}>
	<p class="text-ink-muted" data-testid="rent-basis-help">{m.contracts_rent_basis_help()}</p>
	<TextInput
		id="referenceRate"
		label={m.contracts_rent_basis_rate_label()}
		help={m.contracts_rent_basis_rate_help()}
		bind:value={values.referenceRate}
		inputmode="decimal"
		optional
		error={errors.referenceRate}
		testid="rent-basis-rate-input"
	/>
	<TextInput
		id="cpi"
		label={m.contracts_rent_basis_cpi_label()}
		help={m.contracts_rent_basis_cpi_help()}
		bind:value={values.cpi}
		inputmode="decimal"
		optional
		error={errors.cpi}
		testid="rent-basis-cpi-input"
	/>
	<TextInput
		id="cpiMonth"
		label={m.contracts_rent_basis_cpi_month_label()}
		help={m.contracts_rent_basis_cpi_month_help()}
		bind:value={values.cpiMonth}
		inputmode="decimal"
		optional
		onblur={monthLeft}
		error={errors.cpiMonth}
		testid="rent-basis-cpi-month-input"
	/>
	<Select
		id="cpiBase"
		label={m.contracts_rent_basis_cpi_base_label()}
		help={m.contracts_rent_basis_cpi_base_help()}
		options={bases}
		bind:value={values.cpiBase}
		placeholder={m.contracts_rent_basis_cpi_base_choose()}
		optional
		error={errors.cpiBase}
		testid="rent-basis-cpi-base-select"
	/>
	<DateInput
		id="rentFixedOn"
		label={m.contracts_rent_basis_fixed_on_label()}
		help={m.contracts_rent_basis_fixed_on_help()}
		bind:value={values.rentFixedOn}
		example="31.12.2024"
		optional
		error={errors.rentFixedOn}
		testid="rent-basis-fixed-on-input"
	/>
</Panel>
