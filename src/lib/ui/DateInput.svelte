<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Field from './Field.svelte';
	import IconButton from './IconButton.svelte';
	import { controlClass } from './field';
	import { flushSync, untrack } from 'svelte';
	import { parseSwissDate } from '$lib/swiss-date';
	import { formatDate, formatDateLong } from '$lib/utils/format';

	// Date typed as TT.MM.JJJJ whatever the browser's language; value and form field are YYYY-MM-DD
	let {
		id,
		label,
		value = $bindable(''),
		name,
		help,
		error,
		optional = false,
		min,
		note,
		describedby,
		testid,
		example = `31.12.${new Date().getFullYear()}` // the last day of this year: never in the past
	}: {
		id: string;
		label: string;
		value?: string;
		name?: string;
		help?: string;
		error?: string;
		optional?: boolean;
		min?: string; // limits the calendar only; the page checks the date
		note?: { text: string; testid: string }; // see Field
		describedby?: string; // see Field
		testid: string;
		example?: string;
	} = $props();

	const toText = (iso: string) => (iso ? formatDate(iso) : '');

	let text = $state(toText(value));
	let left = $state(false); // left the field once: only then a half-typed date is wrong
	let calendar = $state<HTMLInputElement>();
	let frame = $state<HTMLElement>();

	// the form emptied (after saving): the date it sends and its words go too; sent (also by Enter): check the date
	$effect(() => {
		const form = frame?.closest('form');
		const reset = () => ((text = ''), (value = ''));
		// before the form data is read: a two-digit year goes out written in full
		const sent = () => flushSync(onblur);
		form?.addEventListener('reset', reset);
		form?.addEventListener('submit', sent, true);
		return () => {
			form?.removeEventListener('reset', reset);
			form?.removeEventListener('submit', sent, true);
		};
	});

	// while typing, "31.12.20" is not yet a date: a two-digit year counts only when the field is left
	const typed = (text: string) => (/\.\d{2}$/.test(text.trim()) ? '' : (parseSwissDate(text) ?? ''));

	// a value set from outside (a draft, the calendar) shows in the field
	$effect(() => {
		if (value !== typed(text)) text = toText(value);
	});

	const invalid = $derived(!!text.trim() && !parseSwissDate(text));
	// checked when leaving the field; a half-typed date is no error yet
	// "1.12" is a real day without its year: say what is missing
	const NO_YEAR = $derived(
		m.ui_date_no_year({
			example: `${text.trim().replace(/\.$/, '').split('.').map((n) => n.padStart(2, '0')).join('.')}.${new Date().getFullYear()}`
		})
	);
	// a day that does not exist, a missing year, or another way of writing it (words, slashes)
	const wrongDate = $derived(
		/^\d{1,2}\.\d{1,2}\.?$/.test(text.trim())
			? NO_YEAR
			: /^(\d{1,2}\.\d{1,2}\.\d{2,4}|\d{8})$/.test(text.trim())
				? m.ui_date_not_a_date({ example })
				: m.ui_date_digits_only({ example })
	);
	const shownError = $derived(invalid && left ? wrongDate : error);
	const wordsId = $derived(`${id}-words`);
	const helpText = $derived(help ? `${help} ${m.ui_date_format()}` : m.ui_date_format());
	const words = $derived(value ? formatDateLong(value) : '');
	// said once, then taken back: the error stays under the field, not twice in the accessibility tree (persona Anna)
	let spoken = $state('');
	let quiet: ReturnType<typeof setTimeout> | undefined;
	const say = (text: string) => {
		clearTimeout(quiet);
		spoken = text;
		quiet = setTimeout(() => (spoken = ''), 2000);
	};
	$effect(() => () => clearTimeout(quiet));
	// the field's own check, said when the field is left; a change takes it back
	const own = $derived(invalid && left ? wrongDate : '');
	$effect(() => say(own));
	// an error of the page only where the focus does not land in a field with an error: where it lands here
	// (focusFirstError, also anew after Enter) or in another one, that field's description is read, and twice was once
	// too often (#743, persona Sven P-1, code review 743-2 C-5); waited for past the page's focus move, and not over
	// the field's own error, which the field shows
	let landed = false;
	let input = $state<HTMLInputElement>();
	$effect(() => {
		if (!error) return;
		landed = false;
		const unless = setTimeout(() => {
			const at = document.activeElement;
			const elsewhere = at !== input && at?.getAttribute('aria-invalid') === 'true';
			if (!landed && !elsewhere && !untrack(() => own)) say(error);
		}, 300);
		return () => clearTimeout(unless);
	});

	function oninput(event: Event & { currentTarget: HTMLInputElement; inputType?: string }) {
		left = false;
		say(''); // the field changed: no old error is said any more (#743, persona Sven P-2)
		const input = event.currentTarget;
		text = input.value;
		// typing at the end: the dots come by themselves after day and month, so the number keypad is enough;
		// an edit in the middle stays as it is, the cursor too
		if (input.selectionStart === input.value.length) {
			const at = text.replace(/\.{2,}/g, '.'); // a dot typed after the automatic one
			text = /^\d{2}$|^\d{1,2}\.\d{2}$/.test(at) && event.inputType !== 'deleteContentBackward' ? `${at}.` : at;
			input.value = text;
		}
		value = typed(text);
	}

	// Enter (in a dialog it confirms): the date counts as when the field is left, «01.01.25» as 2025
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') flushSync(onblur);
	}

	function onblur() {
		left = true;
		value = parseSwissDate(text) ?? '';
		if (value) text = toText(value);
	}
</script>

<div bind:this={frame} class="flex flex-col gap-2">
	<Field
		{id}
		{note}
		{describedby}
		{label}
		help={helpText}
		helpTestid="{testid}-help"
		testid="{testid}-field"
		{example}
		error={shownError}
		{optional}
	>
		{#snippet children(control)}
			<!-- #1629: as wide as a text field; the calendar button stands inside the frame, the date ends before it -->
			<div class="relative">
				<input
					bind:this={input}
					id={control.id}
					type="text"
					inputmode="numeric"
					autocomplete="off"
					value={text}
					{oninput}
					{onblur}
					onfocus={() => (landed = true)}
					{onkeydown}
					aria-required={!optional}
					aria-describedby={[control.describedBy, value && wordsId].filter(Boolean).join(' ')}
					aria-invalid={control.invalid || undefined}
					class="{controlClass(control.invalid)} pr-14 tabular-nums"
					data-testid={testid}
				/>
				<!-- the browser's own calendar lies invisibly over the button: on iOS only a tap that lands on the date field opens
				     its picker (#1653); the button below stays for keyboard and screen reader. Typing stays in the text field.
				     In no form (form=""): the page checks the date, a browser's own check (WebKit) stopped the form here (#566).
				     The hover stays inside the field's border: a transparent border of its width, the background clipped to it -->
				<div
					class="absolute right-0 top-0 flex size-12 items-center justify-center rounded-control border-2 border-transparent bg-clip-padding hover:bg-sunken"
				>
					<IconButton
						icon="calendar"
						label={m.ui_date_open_calendar({ label })}
						onclick={() => calendar?.showPicker?.()}
						testid="{testid}-calendar"
					/>
					<input
						bind:this={calendar}
						type="date"
						form=""
						tabindex="-1"
						aria-hidden="true"
						class="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 opacity-0"
						{value}
						{min}
						onclick={(event) => {
							try {
								event.currentTarget.showPicker?.(); // desktop browsers open it only by this call
							} catch {
								// already open, or not allowed now: the browser's own tap handling stays
							}
						}}
						oninput={(event) => {
							// input, not change: the field's frame takes the error away on input, the date must be in by then
							value = event.currentTarget.value;
							text = toText(value);
						}}
					/>
				</div>
			</div>
		{/snippet}
	</Field>
	{#if name}<input type="hidden" {name} {value} />{/if}
	<!-- always there, so screen readers hear the first date too -->
	<p
		id={wordsId}
		class="font-semibold text-ink empty:hidden"
		aria-live="polite"
		data-testid="{testid}-words"
	>
		{words}
	</p>
	<!-- the focus is in the next field when the check on leaving fails: say it; no paragraph, which a screen reader
	     would read as an empty one while nothing is said (#268) -->
	<div class="sr-only" aria-live="assertive">{spoken}</div>
</div>
