<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Illustration from '$lib/ui/Illustration.svelte';
	import type { Task } from '$lib/overview';

	// One task: what, why, and the way there; the next step is highlighted and holds the main action
	let { task, next }: { task: Task; next: boolean } = $props();
	const links = $derived(task.link ? [task.link] : (task.links ?? []));
</script>

<!-- #1659: text and button stand side by side where the card itself is wide enough, not the window -->
<li
	class="@container rounded-panel border bg-surface p-6 {next ? 'border-accent' : 'border-line'}"
	data-testid="overview-task"
>
	<div class="flex flex-col gap-4 @2xl:flex-row @2xl:items-center">
		{#if task.illustration}
			<Illustration name={task.illustration} />
		{:else}
			<span class="text-accent"><Icon name={task.icon} size={32} /></span>
		{/if}
		<div class="flex flex-1 flex-col gap-1">
			{#if next}<p class="font-semibold text-accent">{m.dashboard_next_step()}</p>{/if}
			<h3 class="text-xl font-bold text-ink">{task.title}</h3>
			<p class="text-ink-muted">{task.text}</p>
			{#each links as link (link.href)}
				<a
					href={link.href}
					class="inline-flex min-h-12 items-center self-start text-accent underline underline-offset-4 hover:text-accent-strong"
					data-testid="overview-task-link">{link.label}</a
				>
			{/each}
		</div>
		<Button variant={next ? 'primary' : 'secondary'} href={task.href}>{task.action}</Button>
	</div>
</li>
