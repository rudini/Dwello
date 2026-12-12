<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import AdministratorSettings from './AdministratorSettings.svelte';
	import ConfigLinks from './ConfigLinks.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// #1527: the Administrators' settings; a Verwalter sees those of the daily work (the pages refuse him too)
	const administrator = $derived(data.user?.role === 'administrator');
</script>

<svelte:head>
	<title>{m.nav_settings()} - Dwello</title>
</svelte:head>

<!-- #1456: three groups of links; the form is on «Absender und Konto» -->
<!-- #1628: as wide as three tiles need for their text; running text keeps max-w-prose -->
<div class="flex max-w-5xl flex-col gap-8" data-testid="config-page">
	<PageHeader title={m.nav_settings()} purpose={m.settings_purpose()} />

	{#if administrator}
		<ConfigLinks
			title={m.settings_group_own()}
			testid="own-links"
			links={[
				{
					key: 'sender',
					href: '/config/sender',
					label: m.settings_sender_account(),
					text: m.settings_sender_account_text(),
					icon: 'send',
					// #690: what the stored IBAN lacks; the form marks the fields
					warnings: [
						...(data.missing.company ? [m.settings_missing_company()] : []),
						...(data.missing.holder ? [m.settings_missing_holder()] : [])
					]
				}
			]}
		/>
	{/if}

	<ConfigLinks />

	{#if administrator}
		<AdministratorSettings {data} {form} />
	{:else}
		<!-- personas Anna, Dr. Weber (#1527): what is missing here, and whom to ask; in the demo nobody gave access -->
		<div
			class="flex max-w-prose flex-col gap-2 text-ink-muted"
			data-testid="config-administrator-hint"
		>
			<!-- #1528: a Betrachter reads what his role allows, not what he would open as Verwalter -->
			{#if data.user?.role === 'viewer'}<p>{m.viewer_hint()}</p>
			{:else}<p>{m.settings_administrator_hint()}</p>
				{#if !data.demo}<p>{m.settings_administrator_ask()}</p>{/if}{/if}
		</div>
	{/if}
</div>
