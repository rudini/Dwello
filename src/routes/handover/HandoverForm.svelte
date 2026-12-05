<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { tick } from 'svelte';
	import { addToast } from '$lib/stores';
	import Alert from '$lib/ui/Alert.svelte';
	import Button from '$lib/ui/Button.svelte';
	import DateInput from '$lib/ui/DateInput.svelte';
	import { focusFirstError } from '$lib/ui/focus-error';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import HandoverItemField from './HandoverItemField.svelte';
	import HandoverReadings from './HandoverReadings.svelte';
	import { roomName } from './handover-names';
	import type { HandoverStart } from '../../../backend/src/api/handover';

	// An Übergabeprotokoll filled at the apartment on the phone: every item «in Ordnung» until chosen otherwise, then
	// a PDF with the tenant's documents to sign on paper (#1521)
	let {
		data,
		form
	}: {
		data: { contractId: string; start: HandoverStart };
		form: { errors?: Record<string, string> } | null;
	} = $props();

	const start = $derived(data.start);
	const moveOut = $derived(start.kind === 'move_out');
	const title = $derived(moveOut ? m.handover_move_out_title() : m.handover_move_in_title());
	const contract = $derived(m.apartments_contract_of({ name: start.tenant }));
	const errors = $derived(form?.errors ?? {});

	let handoverDate = $state('');
	let present = $state('');
	$effect.pre(() => {
		handoverDate ||= start.handoverDate;
		present ||= start.present;
	});
	let busy = $state(false);
	let unanswered = $state(false);
	let formElement = $state<HTMLFormElement>();

	const focusCreate = () =>
		formElement?.querySelector<HTMLElement>('button[type="submit"]')?.focus();

	const submit: SubmitFunction = () => {
		busy = true;
		unanswered = false;
		return async ({ result, update }) => {
			busy = false;
			// not made: the form keeps what was entered (an alert, not a field's error)
			unanswered = result.type === 'error';
			if (unanswered) return tick().then(focusCreate);
			if (result.type === 'redirect') addToast('success', m.handover_created_toast());
			await update({ reset: false });
			focusFirstError(formElement);
		};
	};
</script>

<svelte:head>
	<title>{title} - {start.tenant} - Dwello</title>
</svelte:head>

<div class="flex flex-col gap-8">
	<PageHeader
		{title}
		purpose={start.tenant}
		trail={[
			{ href: '/contracts', label: m.nav_contracts() },
			{ href: `/contracts/${data.contractId}`, label: contract }
		]}
	/>

	<form
		method="POST"
		action="?/create"
		class="flex flex-col gap-6"
		bind:this={formElement}
		use:enhance={submit}
		data-testid="handover-form"
	>
		<Panel>
			<div class="flex flex-col gap-6">
				<p class="text-ink">{m.handover_intro()}</p>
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
						<HandoverItemField room={room.id} {item} {moveOut} {errors} />
					{/each}
				</div>
			</Panel>
		{/each}

		<HandoverReadings />

		{#if unanswered}
			<Alert tone="critical" title={m.ui_action_failed()} testid="form-error">
				<p>{m.handover_create_failed()}</p>
			</Alert>
		{/if}
		<div class="flex flex-col gap-2">
			<p class="text-ink-muted" id="handover-create-help">{m.handover_create_help()}</p>
			<div>
				<Button
					type="submit"
					icon="document-download"
					{busy}
					describedby="handover-create-help"
					testid="handover-create-button"
				>
					{m.handover_create()}
				</Button>
			</div>
		</div>
	</form>
</div>
