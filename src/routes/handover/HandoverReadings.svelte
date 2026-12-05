<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Panel from '$lib/ui/Panel.svelte';
	import Textarea from '$lib/ui/Textarea.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';

	// Meter readings (an empty one: no such meter), the keys handed over and further remarks
	let { errors }: { errors: Record<string, string> } = $props();
	const meters = [
		{ name: 'electricity', label: m.handover_meter_electricity() },
		{ name: 'water', label: m.handover_meter_water() },
		{ name: 'heating', label: m.handover_meter_heating() }
	];
</script>

<Panel title={m.handover_meters()}>
	<div class="flex flex-col gap-6">
		<p class="text-ink-muted">{m.handover_meters_help()}</p>
		{#each meters as meter (meter.name)}
			<TextInput
				id="handover-meter-{meter.name}"
				name={meter.name}
				label={meter.label}
				optional
				inputmode="decimal"
				testid="handover-meter-{meter.name}"
			/>
		{/each}
	</div>
</Panel>

<Panel title={m.handover_remarks()}>
	<div class="flex flex-col gap-6">
		<TextInput
			id="handover-keys"
			name="keys"
			inputmode="numeric"
			label={m.handover_keys()}
			help={m.handover_keys_help()}
			optional
			error={errors.keys}
			testid="handover-keys-input"
		/>
		<Textarea
			id="handover-remarks"
			name="remarks"
			label={m.handover_remarks()}
			help={m.handover_remarks_help()}
			optional
			testid="handover-remarks-input"
		/>
	</div>
</Panel>
