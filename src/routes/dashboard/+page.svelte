<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Icon from '$lib/ui/Icon.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import type { IconName } from '$lib/ui/icons';
	import BuildingFigures from './BuildingFigures.svelte';
	import DeadlineList from './DeadlineList.svelte';
	import BackupNotice from './BackupNotice.svelte';
	import KiModelNotice from './KiModelNotice.svelte';
	import TaskList from './TaskList.svelte';
	import type { PageData } from './$types';

	// What to do now first, then the dates ahead, then the state of the buildings
	let { data }: { data: PageData } = $props();

	const quickActions: { label: string; href: string; icon: IconName }[] = [
		{ label: m.dashboard_add_tenant(), href: '/tenants/new', icon: 'user-add' },
		{ label: m.dashboard_add_contract(), href: '/contracts/new', icon: 'contract' },
		{ label: m.dashboard_add_invoice(), href: '/invoices/new', icon: 'invoice' },
		// several invoices at once, from their files (persona Anna)
		{ label: m.invoices_upload_open(), href: '/invoices?upload', icon: 'document' },
		{ label: m.dashboard_create_statements(), href: '/statements/generate', icon: 'statement' }
	];
</script>

<svelte:head>
	<title>{m.nav_overview()} - Dwello</title>
</svelte:head>

<div class="flex flex-col gap-10">
	<PageHeader title={m.nav_overview()} purpose={m.dashboard_purpose()} />
	<BackupNotice state={data.backup} confirmed={data.backupConfirmed} />
	<KiModelNotice model={data.kiModel} verwalter={data.verwalter} />
	<TaskList tasks={data.tasks} viewer={data.viewer} />
	<DeadlineList deadlines={data.deadlines} />

	<!-- #1528: no control that changes data for a Betrachter -->
	{#if !data.viewer}
		<section aria-labelledby="quick-heading" class="flex flex-col gap-4">
			<h2 id="quick-heading" class="text-xl font-bold text-ink md:text-2xl">{m.dashboard_quick_heading()}</h2>
			<!-- #1628: five tiles stand three and two; two side by side, the fifth takes the row: none alone in half a row -->
			<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="quick-actions">
				{#each quickActions as action (action.href)}
					<li class="sm:last:col-span-2 lg:last:col-span-1" data-testid="quick-action-item">
						<a
							href={action.href}
							data-testid="quick-action"
							class="flex h-full min-h-12 items-center gap-4 rounded-panel border border-line bg-surface p-4 font-semibold text-accent hover:bg-accent-soft"
						>
							<Icon name={action.icon} size={24} />
							{action.label}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<BuildingFigures {data} />
</div>
