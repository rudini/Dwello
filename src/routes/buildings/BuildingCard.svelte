<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { occupancyParts } from '$lib/apartment';
	import { buildingTypeLabel } from '$lib/building-type';
	import type { BuildingWithStats } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';

	// The whole card opens the building; its name is the link text. The route opens Google Maps.
	let { building }: { building: BuildingWithStats } = $props();

	const place = $derived(`${building.address}, ${building.postalCode} ${building.city}`);
	const routeUrl = $derived(
		`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${place}, Switzerland`)}`
	);
	const details = $derived(
		[
			building.buildingType && buildingTypeLabel(building.buildingType),
			building.yearBuilt && m.buildings_year_built_value({ year: building.yearBuilt })
		].filter(Boolean)
	);
</script>

<li
	class="relative flex min-w-0 flex-col gap-4 rounded-panel border border-line bg-surface p-6 hover:border-line-strong"
	data-testid="building-card-{building.id}"
>
	<div class="flex flex-col gap-2">
		<h3 class="break-words text-lg font-semibold text-ink">
			<a
				href="/buildings/{building.id}"
				class="text-accent underline underline-offset-4 after:absolute after:inset-0 hover:text-accent-strong"
				>{building.name || building.address}</a
			>
		</h3>
		<p class="flex min-w-0 items-center gap-2 break-words text-ink-muted">
			<Icon name="location" /><span class="min-w-0"
				>{place}{building.canton ? ` (${building.canton})` : ''}</span
			>
		</p>
		{#if details.length}<p class="text-ink-muted">{details.join(', ')}</p>{/if}
	</div>
	<ul class="flex flex-wrap gap-x-6 gap-y-2 text-ink">
		<li class="flex items-center gap-2">
			<span class="text-ink-muted"><Icon name="apartment" /></span>
			{building.apartmentCount}
			{building.apartmentCount === 1 ? m.buildings_apartment_one() : m.buildings_apartment_many()}
		</li>
		{#each occupancyParts(building) as part (part)}<li>{part}</li>{/each}
	</ul>
	<div class="relative z-10">
		<!-- #1626: a text link, so the label with its note on the new tab stays on one line on the phone -->
		<a
			href={routeUrl}
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex min-h-12 items-center gap-2 font-semibold text-accent underline underline-offset-4 hover:text-accent-strong"
			data-testid="building-route-link"
			><Icon name="way" /><span
				>{m.buildings_plan_route()}
				<span class="sr-only"
					>{m.buildings_route_to({ name: building.name || building.address })}</span
				>
				{m.ui_opens_new_tab()}</span
			></a
		>
	</div>
</li>
