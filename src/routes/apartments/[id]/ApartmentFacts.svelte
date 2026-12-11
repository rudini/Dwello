<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { floorLabel, statusHelp, statusText, statusIcons, statusTones } from '$lib/apartment';
	import type { ApartmentStatus } from '$lib/types';
	import { formatDate, normalizeDecimal } from '$lib/utils/format';
	import Badge from '$lib/ui/Badge.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import SizeChanges from './SizeChanges.svelte';

	// The apartment's Mietstatus, explained, and its size and floor
	let {
		apartment,
		sizeChangeError
	}: {
		sizeChangeError?: string; // #1301: removing the last change failed
		apartment: {
			status: ApartmentStatus;
			nextContractStart: string | null;
			currentContractEnd?: string | null;
			lastContractEnd?: string | null;
			rooms: string;
			floor: number;
			area: string;
			discontinuedFrom?: string | null;
			earlierSizes?: { until: string; area: string; rooms: string }[];
		};
	} = $props();

	const facts = $derived([
		{ key: 'rooms', label: m.apartments_rooms(), value: normalizeDecimal(apartment.rooms) },
		{ key: 'floor', label: m.apartments_floor(), value: floorLabel(apartment.floor) },
		{ key: 'area', label: m.apartments_area(), value: `${normalizeDecimal(apartment.area)} m²` },
		// #1284: only where the apartment no longer exists from a day
		...(apartment.discontinuedFrom
			? [
					{
						key: 'discontinued',
						label: m.apartments_fact_discontinued(),
						value: formatDate(apartment.discontinuedFrom)
					}
				]
			: [])
	]);
</script>

<Panel title={m.apartments_facts_title()}>
	<!-- by the width of its card, which stands in the narrow column of the page (#1625) -->
	<div class="@container">
		<dl class="grid gap-6 @lg:grid-cols-2">
			<div
				class="flex flex-col items-start gap-2 @lg:col-span-2"
				data-testid="apartment-info-status"
			>
				<dt class="text-ink-muted">{m.apartments_status()}</dt>
				<dd class="flex flex-col items-start gap-2">
					<Badge
						tone={statusTones[apartment.status]}
						icon={statusIcons[apartment.status]}
						label={statusText(apartment)}
					/>
					<span class="text-ink-muted">{statusHelp[apartment.status]}</span>
					{#if apartment.status === 'vacant'}
						<span class="text-ink-muted">{m.apartments_vacancy_costs_help()}</span>
					{/if}
				</dd>
			</div>
			{#each facts as fact (fact.key)}
				<div class="flex flex-col gap-2" data-testid="apartment-info-{fact.key}">
					<dt class="text-ink-muted">{fact.label}</dt>
					<dd class="text-xl font-semibold tabular-nums text-ink">{fact.value}</dd>
				</div>
			{/each}
		</dl>
	</div>
	{#if apartment.earlierSizes?.length}
		<SizeChanges sizes={apartment.earlierSizes} serverError={sizeChangeError} />
	{/if}
</Panel>
