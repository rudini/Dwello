<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import {
		floorLabel,
		moveOutText,
		roomsLabel,
		statusText,
		statusIcons,
		statusTones
	} from '$lib/apartment';
	import type { Apartment } from '$lib/types';
	import { normalizeDecimal } from '$lib/utils/format';
	import Badge from '$lib/ui/Badge.svelte';
	import { row } from '$lib/ui/ResultList.svelte';

	// The building's apartments, floor by floor from the bottom; a whole row opens its apartment
	let { apartments }: { apartments: Apartment[] } = $props();

	const floors = $derived([...new Set(apartments.map((a) => a.floor))].sort((a, b) => a - b));
</script>

<div class="flex flex-col gap-6">
	{#each floors as floor (floor)}
		<div class="flex flex-col gap-2">
			<h3 class="text-lg font-semibold text-ink" data-testid="apartment-floor">
				{floorLabel(floor)}
			</h3>
			<ul
				class="flex flex-col divide-y divide-line rounded-panel border border-line bg-surface @container"
			>
				{#each apartments.filter((a) => a.floor === floor) as apartment (apartment.id)}
					<li class={row.item} data-testid="apartment-row-{apartment.id}">
						<div class={row.name}>
							<a
								href="/apartments/{apartment.id}"
								class="font-semibold text-accent underline underline-offset-4 after:absolute after:inset-0 hover:text-accent-strong"
								>{m.buildings_apartment_number({ number: apartment.number })}</a
							>
						</div>
						<div class="{row.context} flex flex-wrap gap-x-4 gap-y-1">
							<span class="whitespace-nowrap"
								>{roomsLabel(normalizeDecimal(String(apartment.rooms)))}</span
							>
							<span class="whitespace-nowrap">{normalizeDecimal(String(apartment.area))} m²</span>
							<!-- #664: the move-out until its Schlussabrechnung exists -->
							{#if apartment.moveOut}
								<span class="basis-full" data-testid="apartment-move-out"
									>{moveOutText(apartment.moveOut)}</span
								>
							{/if}
						</div>
						<div class={row.status}>
							<Badge
								tone={statusTones[apartment.status]}
								icon={statusIcons[apartment.status]}
								label={statusText(apartment)}
							/>
						</div>
					</li>
				{/each}
			</ul>
		</div>
	{/each}
</div>
