<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import Icon from './Icon.svelte';

	// The rest of a long help text, closed at first (#751, #1627): its start stays where it helps, this opens on request
	let {
		label = m.ui_more(),
		about,
		summary,
		testid,
		children
	}: {
		label?: string; // names what stands behind it, where that must be seen without opening
		about?: string; // what the text belongs to, for a screen reader: tells several «Mehr dazu» of a page apart
		summary?: Snippet; // in place of the label, e.g. a heading that stays visible
		testid?: string;
		children: Snippet;
	} = $props();
</script>

<details class="group" data-testid={testid}>
	<!-- the browser's own triangle goes: list-none, and the marker of older Safari (#1637) -->
	<summary
		data-testid={testid && `${testid}-label`}
		aria-label={about && m.ui_more_about({ about })}
		class="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold text-accent-strong underline [&::-webkit-details-marker]:hidden"
	>
		<span class="transition-transform group-open:rotate-90"><Icon name="chevron-right" /></span>
		{#if summary}{@render summary()}{:else}{label}{/if}
	</summary>
	<div class="flex flex-col gap-2 text-ink-muted" data-testid={testid && `${testid}-text`}>
		{@render children()}
	</div>
</details>
