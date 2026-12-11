<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { setContext, type Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	// Where am I (trail, title), what is this page for, and its one main action
	let {
		title,
		purpose,
		purposeMore,
		trail = [],
		action
	}: {
		title: string;
		purpose?: string;
		purposeMore?: Snippet; // the rest of a long purpose: a MoreHelp of the page (#1627)
		trail?: { href: string; label: string }[];
		action?: Snippet;
	} = $props();

	// #1623: a Button in the header places itself: the main action first on the phone, «Löschen» set apart
	setContext('page-header', true);
</script>

<header class="flex flex-col gap-4">
	{#if trail.length}
		<nav aria-label={m.ui_breadcrumb()}>
			<ol class="flex flex-wrap items-center gap-2 text-ink-muted">
				{#each trail as link, index (link.href)}
					<li class="flex items-center gap-2">
						<a
							href={link.href}
							class="inline-flex min-h-12 items-center text-accent underline underline-offset-4 hover:text-accent-strong"
							data-testid="breadcrumb-link">{link.label}</a
						>
						<!-- #1623: the phone leaves out the current page, which the title says, and the separator before it -->
						<span
							class={index === trail.length - 1 ? 'hidden md:flex' : 'flex'}
							data-testid="breadcrumb-separator"><Icon name="chevron-right" size={16} /></span
						>
					</li>
				{/each}
				<li aria-current="page" class="hidden text-ink md:block">{title}</li>
			</ol>
		</nav>
	{/if}
	<!-- #1623: from md the actions stand on the title's line and the purpose below both, at full width; the title
	     keeps at least 18rem and the actions wrap below it instead of squeezing it -->
	<div class="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:justify-between">
		<!-- Focusable from script: after an action removes the focused button, focus returns here.
		     Long German words hyphenate (lang="de" in app.html) instead of widening the page.
		     Below the width at which the menu folds in, 24 px instead of 30 px -->
		<h1
			tabindex="-1"
			class="min-w-0 hyphens-auto break-words text-2xl font-bold leading-tight text-ink md:grow md:basis-72 md:text-3xl"
		>
			{title}
		</h1>
		<!-- a block of its own at full width: on the text, max-w-prose would cap the basis and let it stand beside a short title -->
		{#if purpose}<div class="md:order-last md:basis-full">
				<p class="max-w-prose text-lg text-ink-muted" data-testid="page-purpose">{purpose}</p>
				{#if purposeMore}<div class="max-w-prose">{@render purposeMore()}</div>{/if}
			</div>{/if}
		<!-- below 640 px one action per row, all as wide as the page: a block, no button alone on a line (#740) -->
		{#if action}<div
				class="flex flex-col gap-4 sm:flex-row sm:flex-wrap"
				data-testid="page-header-actions"
			>
				{@render action()}
			</div>{/if}
	</div>
</header>
