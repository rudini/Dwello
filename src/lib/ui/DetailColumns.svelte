<script lang="ts">
	import type { Snippet } from 'svelte';

	// The two columns of a detail page (#1625): content and lists in the wide one, master data and related links in
	// the narrow one on the right. Below each other where its region is narrower than 56rem, the master data first;
	// mainFirst where the content itself carries the master data (a Rechnung).
	let {
		main,
		side,
		mainFirst = false
	}: { main: Snippet; side: Snippet; mainFirst?: boolean } = $props();
</script>

{#snippet wide()}
	<div class="flex min-w-0 flex-col gap-8 @4xl:col-span-2" data-testid="detail-main">
		{@render main()}
	</div>
{/snippet}

<!-- by the region's width, not the window's: the menu takes a part of it -->
<div class="@container">
	<div class="grid items-start gap-8 @4xl:grid-cols-3">
		{#if mainFirst}{@render wide()}{/if}
		<div class="flex min-w-0 flex-col gap-8 @4xl:order-last" data-testid="detail-side">
			{@render side()}
		</div>
		{#if !mainFirst}{@render wide()}{/if}
	</div>
</div>
