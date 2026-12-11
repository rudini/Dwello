<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { statusHelp, statusLabels, statusIcons, statusTones } from '$lib/apartment';
	import type { ApartmentStatus } from '$lib/types';
	import Badge from '$lib/ui/Badge.svelte';
	import MoreHelp from '$lib/ui/MoreHelp.svelte';
	import Panel from '$lib/ui/Panel.svelte';

	// What the status words of the list mean, in plain words instead of a tooltip
	const statuses = Object.keys(statusLabels) as ApartmentStatus[];
</script>

<!-- #1627: the heading stays visible, the explanations open on request -->
<Panel testid="apartment-status-legend">
	<MoreHelp testid="apartment-status-legend-more">
		{#snippet summary()}
			<h2 class="text-xl font-bold leading-tight text-ink">{m.apartments_legend_title()}</h2>
		{/snippet}
		<!-- by the width of its card: narrow beside the Wohnungen of a Gebäude (#1625) -->
		<div class="@container">
			<dl class="grid gap-4 @2xl:grid-cols-2">
				{#each statuses as status (status)}
					<div class="flex flex-col items-start gap-2">
						<dt>
							<Badge
								tone={statusTones[status]}
								icon={statusIcons[status]}
								label={statusLabels[status]}
							/>
						</dt>
						<dd class="text-ink-muted">{statusHelp[status]}</dd>
					</div>
				{/each}
			</dl>
		</div>
		<p class="text-ink-muted">
			{m.apartments_legend_text()}
		</p>
	</MoreHelp>
</Panel>
