<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import RadioGroup from '$lib/ui/RadioGroup.svelte';
	import Textarea from '$lib/ui/Textarea.svelte';
	import type { HandoverItem } from '../../../backend/src/api/handover';
	import { ITEMS } from './handover-names';

	// One item of a room: «in Ordnung», «Mangel» or «nicht vorhanden» (Fachreview 1521-1 V-1); a defect with its
	// description and, at Auszug, whether the tenant is liable, nothing preselected (M-1)
	let {
		room,
		roomLabel,
		item,
		moveOut,
		errors
	}: {
		room: string;
		roomLabel: string; // the same items repeat in every room: each choice names its room (persona Sven 1521 P-1)
		item: HandoverItem;
		moveOut: boolean;
		errors: Record<string, string>;
	} = $props();

	const key = $derived(`${room}/${item}`);
	const id = $derived(`handover-${room}-${item.replace('_', '-')}`); // kebab-case: mirror-cabinet
	let condition = $state('ok');
	let note = $state('');
	let liability = $state('');
	const states = [
		{ value: 'ok', label: m.handover_state_ok() },
		{ value: 'defect', label: m.handover_state_defect() },
		{ value: 'absent', label: m.handover_state_absent() }
	];
	const liabilities = [
		{ value: 'tenant', label: m.handover_liability_tenant() },
		{ value: 'wear', label: m.handover_liability_wear() }
	];
</script>

<div class="flex flex-col gap-4" data-testid="{id}">
	<RadioGroup
		name="state:{key}"
		legend="{roomLabel} · {ITEMS[item]()}"
		options={states}
		bind:value={condition}
		testid="{id}-state"
	/>
	{#if condition === 'defect'}
		<Textarea
			id="{id}-note"
			name="note:{key}"
			label={m.handover_defect_note()}
			help={m.handover_defect_note_help()}
			rows={2}
			error={errors[`note:${key}`]}
			bind:value={note}
			testid="{id}-note"
		/>
		{#if moveOut}
			<RadioGroup
				name="liability:{key}"
				legend={m.handover_liability()}
				help={m.handover_liability_help()}
				options={liabilities}
				error={errors[`liability:${key}`]}
				bind:value={liability}
				testid="{id}-liability"
			/>
		{/if}
	{/if}
</div>
