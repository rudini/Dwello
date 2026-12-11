<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import EmptyState from '$lib/ui/EmptyState.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import type { Task } from '$lib/overview';
	import TaskCard from './TaskCard.svelte';

	// The work of today, in order; the first task is the one main action of the overview. A Betrachter has none: where
	// every visit starts, what the role allows and whom to ask (#1528, persona Anna 1528 P-1, P-2)
	let { tasks, viewer = false }: { tasks: Task[]; viewer?: boolean } = $props();
</script>

<section aria-labelledby="tasks-heading" class="flex flex-col gap-4">
	<h2 id="tasks-heading" class="text-xl font-bold text-ink md:text-2xl">{m.dashboard_tasks_heading()}</h2>
	{#if viewer}
		<p class="text-ink" data-testid="dashboard-viewer-hint">{m.viewer_hint()}</p>
	{:else if tasks.length}
		<ol class="flex flex-col gap-4">
			{#each tasks as task, i (task.id)}
				<TaskCard {task} next={i === 0} />
			{/each}
		</ol>
	{:else}
		<Panel>
			<EmptyState
				title={m.dashboard_all_done()}
				text={m.dashboard_all_done_text()}
				illustration="done"
			/>
		</Panel>
	{/if}
</section>
