<script lang="ts">
	import type { Snippet } from 'svelte';

	// Data table: a caption, column heads, amounts right-aligned with tabular figures; scrolls sideways on narrow screens
	let {
		caption,
		captionHidden = false,
		columns,
		dense = false,
		children,
		testid
	}: {
		caption: string;
		captionHidden?: boolean;
		columns: { label: string; numeric?: boolean; hidden?: boolean }[];
		dense?: boolean; // many numeric columns: half the space between them, so the table fits a narrower region (#1624)
		children: Snippet;
		testid?: string;
	} = $props();

	const space = $derived(
		dense ? { head: 'px-2', cells: '[&_td]:px-2' } : { head: 'px-4', cells: '[&_td]:px-4' }
	);
</script>

<!-- A scrollable region must be reachable by keyboard (WCAG 2.1.1) -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->

<div
	class="overflow-x-auto rounded-panel border border-line bg-surface"
	role="region"
	aria-label={caption}
	tabindex="0"
>
	<!-- a caption not shown names the table instead: an sr-only caption is as wide as its text and counts as cut off
	     where the table just fits (#1624) -->
	<table
		class="w-full border-collapse text-left"
		aria-label={captionHidden ? caption : undefined}
		data-testid={testid}
	>
		{#if !captionHidden}
			<caption class="px-4 py-4 text-left text-lg font-semibold text-ink">{caption}</caption>
		{/if}
		<thead class="bg-sunken">
			<tr>
				{#each columns as column, i (i)}
					<th
						scope="col"
						class="{space.head} py-4 font-semibold text-ink {column.numeric ? 'text-right' : ''}"
					>
						<!-- no inline element around a label shown: Firefox reads one as cut off sideways -->
						{#if column.hidden}<span class="sr-only">{column.label}</span>{:else}{column.label}{/if}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody class="divide-y divide-line tabular-nums {space.cells} [&_td]:py-4">
			{@render children()}
		</tbody>
	</table>
</div>
