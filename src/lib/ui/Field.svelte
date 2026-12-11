<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { getContext, type Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import MoreHelp from './MoreHelp.svelte';
	import { helpBelowKey, type FieldControl } from './field';

	// Label above, visible help with example, the control, then the error: the frame of every form field
	let {
		id,
		label,
		help,
		more,
		example,
		error,
		optional = false,
		note,
		helpTestid,
		labelTestid,
		testid,
		invalidBy,
		describedby,
		children
	}: {
		id: string;
		label: string;
		help?: string;
		more?: string; // the rest of a long help, behind «Mehr dazu» (#1627)
		example?: string;
		error?: string;
		optional?: boolean;
		note?: { text: string; testid: string; quiet?: boolean }; // a caution about the value, e.g. that the KI read it without being sure; quiet: only a hint
		labelTestid?: string;
		helpTestid?: string;
		testid?: string; // the whole field, label to error: a test finds the error of this field (#499)
		invalidBy?: string; // the id of another field's error that names this field too, e.g. an empty required one
		describedby?: string; // the id of a hint elsewhere on the page about this field's value (#665)
		children: Snippet<[FieldControl]>;
	} = $props();

	// The error belongs to what was sent: editing the field (input, also on selects) takes it away, the next submit
	// checks again. Not «change»: browsers send it after Enter, when a dialog has just checked
	let frame = $state<HTMLElement>();
	let corrected = $state<string>(); // the error the field was changed after
	const shown = $derived(error === corrected ? undefined : error);
	let edited = $state(false); // the form changed since invalidBy was set: the error it points to may be gone
	const flagged = $derived(invalidBy && !edited ? invalidBy : undefined);
	const change = () => {
		corrected = error;
		edited = true;
	};
	// a check that cleared the error starts over: the same error set again is shown again
	$effect(() => {
		if (!error) corrected = undefined;
	});
	$effect(() => {
		if (!invalidBy) edited = false;
	});
	$effect(() => {
		const form = frame?.closest('form');
		const check = () => {
			corrected = undefined;
			edited = false;
		};
		const changed = () => (edited = true);
		form?.addEventListener('submit', check, true);
		form?.addEventListener('input', changed);
		return () => {
			form?.removeEventListener('submit', check, true);
			form?.removeEventListener('input', changed);
		};
	});

	// in a FilterBar the help follows the control (shown last; filters have no note or error), read in the same order
	const helpPlace = getContext<boolean>(helpBelowKey) ? 'order-last' : '';
	const helpId = $derived(`${id}-help`);
	const errorId = $derived(`${id}-error`);
	const noteId = $derived(`${id}-note`);
	const invalid = $derived(!!shown || !!flagged);
	const hasHelp = $derived(!!(help || example));
	// a quiet note is only a hint, not a warning (#245, persona Helga of #233)
	const warning = $derived(!note?.quiet);
	const noteLook = $derived(warning ? 'font-semibold text-caution' : 'text-ink-muted');
	// the error first, heard right after the focus jump; then a caution about the value, a hint about it too: both are
	// missed at the end of a long help (persona Sven, #677)
	const describedBy = $derived(
		// a refusal that names this field's own error (#1166) adds no second reference to it
		[
			shown && errorId,
			flagged !== errorId && flagged,
			note && noteId,
			describedby,
			hasHelp && helpId
		]
			.filter(Boolean)
			.join(' ') || undefined
	);
</script>

<div bind:this={frame} class="flex flex-col gap-2" oninput={change} data-testid={testid}>
	<label for={id} class="font-semibold text-ink" data-testid={labelTestid}>
		{label}
		{#if optional}<span class="font-normal text-ink-muted">{m.ui_optional()}</span>{/if}
	</label>
	{#if hasHelp}
		<p id={helpId} class="text-ink-muted {helpPlace}" data-testid={helpTestid}>
			{help ?? ''}
			{#if example}<span class="whitespace-nowrap" data-testid="{helpId}-example">{m.ui_example({ example })}</span>{/if}
		</p>
		{#if more}
			<MoreHelp about={label} testid="{helpId}-more"><p>{more}</p></MoreHelp>
		{/if}
	{/if}
	{@render children({ id, describedBy, invalid })}
	{#if note}
		<p
			id={noteId}
			class="flex items-start gap-2 {noteLook}"
			data-testid={note.testid}
		>
			{#if warning}<Icon name="warning" />{/if}
			{note.text}
		</p>
	{/if}
	{#if shown}
		<p
			id={errorId}
			class="flex items-start gap-2 font-semibold text-critical"
			data-testid="form-error"
		>
			<Icon name="error" />
			{shown}
		</p>
	{/if}
</div>
