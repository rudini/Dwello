<script lang="ts">
	import Field from './Field.svelte';
	import { controlClass } from './field';

	let {
		id,
		label,
		value = $bindable(''),
		name,
		type = 'text',
		help,
		more,
		example,
		error,
		optional = false,
		required,
		placeholder,
		autocomplete,
		inputmode,
		min,
		max,
		disabled = false,
		onblur,
		note,
		helpTestid,
		invalidBy,
		testid
	}: {
		id: string;
		label: string;
		value?: string;
		name?: string;
		type?: 'text' | 'email' | 'tel' | 'number' | 'url' | 'password'; // dates: DateInput
		help?: string;
		more?: string; // see Field
		example?: string;
		error?: string;
		optional?: boolean;
		required?: boolean; // announced as required; without it, unless optional (a filter is neither, #682)
		placeholder?: string;
		autocomplete?: HTMLInputElement['autocomplete'];
		inputmode?: 'decimal' | 'numeric' | 'tel' | 'email';
		min?: string;
		max?: string;
		disabled?: boolean;
		onblur?: () => void;
		testid?: string;
		note?: { text: string; testid: string }; // see Field
		helpTestid?: string;
		invalidBy?: string; // see Field
	} = $props();
</script>

<Field {id} {note} {label} {help} {more} {example} {error} {optional} {helpTestid} {invalidBy}>
	{#snippet children(control)}
		<input
			id={control.id}
			{name}
			{type}
			bind:value
			{placeholder}
			{autocomplete}
			{inputmode}
			{min}
			{max}
			{disabled}
			{onblur}
			aria-required={required ?? !optional}
			aria-describedby={control.describedBy}
			aria-invalid={control.invalid || undefined}
			class={controlClass(control.invalid)}
			data-testid={testid}
		/>
	{/snippet}
</Field>
