<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import Icon from '$lib/ui/Icon.svelte';
	import type { IconName } from '$lib/ui/icons';
	import Panel from '$lib/ui/Panel.svelte';

	type Link = {
		key: string;
		href: string;
		label: string;
		text: string;
		icon: IconName;
		warnings?: string[]; // #1456: what the page behind the link still lacks
	};

	// #1456: one group of the overview «Einstellungen». By default the master data pages, named and ordered as in the
	// main navigation
	const masterData = (): Link[] => [
		{
			key: 'categories',
			href: '/config/categories',
			label: m.nav_categories(),
			text: m.settings_link_categories(),
			icon: 'category'
		},
		{
			key: 'distribution-keys',
			href: '/config/distribution-keys',
			label: m.nav_distribution_keys(),
			text: m.settings_link_keys(),
			icon: 'sliders'
		},
		{
			key: 'heating-profiles',
			href: '/config/heating-profiles',
			label: m.nav_heating_profiles(),
			text: m.settings_link_profiles(),
			icon: 'heating'
		}
	];

	let {
		title = m.settings_group_statement(),
		testid = 'quick-links',
		links = masterData(),
		children
	}: { title?: string; testid?: string; links?: Link[]; children?: Snippet } = $props();

	// #1628: where the group is 56rem wide, three entries stand side by side, others two by two, wide enough for
	// their text; the last of an odd number takes the whole row, so none stands alone in half a row
	const layout = $derived(
		links.length === 3
			? { list: '@4xl:grid-cols-3', entry: '' }
			: { list: '@4xl:grid-cols-2', entry: '@4xl:last:odd:col-span-2' }
	);
</script>

<Panel {title} testid="settings-group">
	<!-- by the width of the group, not the window's: beside the menu the tiles would be too narrow for their text -->
	<div class="@container">
	<ul class="grid gap-4 {layout.list}" data-testid={testid}>
		{#each links as link (link.key)}
			<!-- The whole card opens the page; its name is the link -->
			<li
				class="relative flex items-start gap-4 rounded-panel border border-line p-4 hover:border-line-strong {layout.entry}"
				data-testid="quick-link-{link.key}"
			>
				<span class="text-accent"><Icon name={link.icon} size={24} /></span>
				<!-- min-w-0 and break-words: a long word («Wiederherstellungscode») wraps at 150 % instead of leaving the card (persona helga-718c P-4) -->
				<div class="flex min-w-0 flex-col gap-1 break-words">
					<a
						href={link.href}
						class="font-semibold text-accent underline underline-offset-4 after:absolute after:inset-0"
						aria-describedby="{link.key}-about"
						data-testid="settings-entry-name">{link.label}</a
					>
					<!-- read with the link: its explanation and what is missing (persona Sven settings-overview P-1) -->
					<div id="{link.key}-about" class="flex flex-col gap-1">
						<p class="text-ink-muted">{link.text}</p>
						{#each link.warnings ?? [] as warning (warning)}
							<p
								class="flex items-start gap-2 font-semibold text-critical"
								data-testid="{link.key}-missing"
							>
								<Icon name="warning" />
								{warning}
							</p>
						{/each}
					</div>
				</div>
			</li>
		{/each}
	</ul>
	</div>
	{@render children?.()}
</Panel>
