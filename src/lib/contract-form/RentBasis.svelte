<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { rentBasisShown } from './rent-basis-shown';
	import Panel from '$lib/ui/Panel.svelte';

	// «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524); without it, what is missing and where it is
	let { shown }: { shown: ReturnType<typeof rentBasisShown> } = $props();
</script>

<Panel title={m.contracts_rent_basis_title()}>
	{#if shown}
		<dl class="flex flex-col gap-4 tabular-nums">
			{#each [[m.contracts_rent_basis_rate_shown_label(), shown.referenceRate, 'contract-reference-rate'], [m.contracts_rent_basis_cpi_shown_label(), shown.cpi, 'contract-cpi'], [m.contracts_rent_basis_fixed_on_label(), shown.rentFixedOn, 'contract-rent-fixed-on']] as [label, value, testid] (testid)}
				<div>
					<dt class="text-ink-muted">{label}</dt>
					<dd class="font-semibold text-ink" data-testid={testid}>{value}</dd>
				</div>
			{/each}
		</dl>
	{:else}
		<p class="text-ink-muted" data-testid="contract-rent-basis-missing">
			{m.contracts_rent_basis_missing()}
		</p>
	{/if}
</Panel>
