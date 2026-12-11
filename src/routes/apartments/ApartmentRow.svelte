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
	import type { ApartmentListItem } from '$lib/types';
	import { normalizeDecimal } from '$lib/utils/format';
	import Badge from '$lib/ui/Badge.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { row } from '$lib/ui/ResultList.svelte';

	// One apartment in the list: the whole row opens it; its number is the link text
	let { apartment }: { apartment: ApartmentListItem } = $props();

	const facts = $derived([
		{ icon: 'floor', text: floorLabel(apartment.floor) },
		{
			icon: 'rooms',
			text: roomsLabel(normalizeDecimal(String(apartment.rooms)))
		},
		{ icon: 'ruler', text: `${normalizeDecimal(String(apartment.area))} m²` }
	] as const);
</script>

<li class={row.item} data-testid="apartment-card-{apartment.id}">
	<div class={row.name}>
		<h3 class="font-semibold">
			<a
				href="/apartments/{apartment.id}"
				class="text-accent underline underline-offset-4 after:absolute after:inset-0 hover:text-accent-strong"
			>
				{m.buildings_apartment_number({ number: apartment.number })}
			</a>
		</h3>
		<p class="text-ink-muted">{apartment.buildingName}</p>
	</div>
	<div class="{row.context} flex flex-col gap-1">
		<ul class="flex flex-wrap gap-x-4 gap-y-1">
			{#each facts as fact (fact.icon)}
				<li class="flex items-center gap-2 whitespace-nowrap">
					<span class="text-ink-muted"><Icon name={fact.icon} /></span>{fact.text}
				</li>
			{/each}
		</ul>
		<!-- #664: the move-out until its Schlussabrechnung exists; the row's one link stays the apartment -->
		{#if apartment.moveOut}
			<p data-testid="apartment-move-out">{moveOutText(apartment.moveOut)}</p>
		{/if}
	</div>
	<div class={row.status}>
		<Badge
			tone={statusTones[apartment.status]}
			icon={statusIcons[apartment.status]}
			label={statusText(apartment)}
			testid="apartment-status"
		/>
	</div>
</li>
