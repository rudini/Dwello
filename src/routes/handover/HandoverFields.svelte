<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { untrack } from 'svelte';
	import DateInput from '$lib/ui/DateInput.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';
	import HandoverItemField from './HandoverItemField.svelte';
	import HandoverReadings from './HandoverReadings.svelte';
	import { roomName } from './handover-names';
	import { languageLabels } from '$lib/tenant';
	import type { HandoverStart } from '../../../backend/src/api/handover';

	// What the protocol holds: the Übergabetag and who is present (proposed from the contract), every item of every
	// room, the meter readings, keys and remarks
	let { start, errors }: { start: HandoverStart; errors: Record<string, string> } = $props();

	const moveOut = $derived(start.kind === 'move_out');
	let handoverDate = $state(untrack(() => start.handoverDate));
	let present = $state(untrack(() => start.present));
</script>

<Panel>
	<div class="flex flex-col gap-6">
		<p class="text-ink">{m.handover_intro()}</p>
		<!-- the free texts are not translated (persona Dr. Weber 1521 P-1) -->
		<p class="text-ink" data-testid="handover-pdf-language">
			{m.handover_pdf_language({ language: languageLabels[start.language] })}
		</p>
		{#if moveOut}
			<p class="text-ink" data-testid="handover-move-out-hint">{m.handover_move_out_hint()}</p>
		{/if}
		<DateInput
			id="handover-day"
			name="handoverDate"
			label={m.handover_day()}
			help={moveOut ? m.handover_day_help_move_out() : m.handover_day_help_move_in()}
			error={errors.handoverDate}
			bind:value={handoverDate}
			testid="handover-day-input"
		/>
		<TextInput
			id="handover-present"
			name="present"
			label={m.handover_present()}
			help={m.handover_present_help()}
			optional
			bind:value={present}
			testid="handover-present-input"
		/>
	</div>
</Panel>

{#each start.rooms as room (room.id)}
	<Panel title={roomName(room)} testid="handover-room-{room.id}">
		<div class="flex flex-col gap-6">
			{#each room.items as item (item)}
				<HandoverItemField room={room.id} roomLabel={roomName(room)} {item} {moveOut} {errors} />
			{/each}
		</div>
	</Panel>
{/each}

<HandoverReadings {errors} />
