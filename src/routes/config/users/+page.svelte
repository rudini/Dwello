<script lang="ts">
	import { enhance } from '$app/forms';
	import { m } from '$lib/paraglide/messages';
	import ActionDialog from '$lib/ui/ActionDialog.svelte';
	import Alert from '$lib/ui/Alert.svelte';
	import Button from '$lib/ui/Button.svelte';
	import LiveRegion from '$lib/ui/LiveRegion.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import Select from '$lib/ui/Select.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';
	import UserRow from '$lib/users/UserRow.svelte';
	import CopyButton from '../access-keys/CopyButton.svelte';
	import type { ActionData, PageData } from './$types';

	// #1527: the users of this Dwello with their role and state; only Administrators open this page
	let { data, form }: { data: PageData; form: ActionData } = $props();

	type User = PageData['users'][number];
	const roles = () => [
		{ value: 'manager', label: m.role_verwalter() },
		{ value: 'administrator', label: m.role_administrator() }
	];

	let email = $state('');
	let role = $state('manager');
	// a change the signed-in Administrator makes to themself and cannot take back: confirmed with its consequence
	let ownChange = $state<{ id: string; role?: string; active?: string } | null>(null);
	// #1533: a deactivated user, removed for good after the confirmation
	let toRemove = $state<User | null>(null);
	const link = $derived(form && 'link' in form ? form.link : null);
	const changed = $derived(form && 'changed' in form ? form.changed : null);
	const added = $derived(form && 'added' in form ? form.added : null);
	const refused = $derived(form && 'error' in form ? form.error : null);
</script>

<svelte:head>
	<title>{m.settings_users_title()} - Dwello</title>
</svelte:head>

<div class="flex flex-col gap-8" data-testid="users-page">
	<PageHeader
		title={m.settings_users_title()}
		purpose={m.users_purpose()}
		trail={[{ href: '/config', label: m.nav_settings() }]}
	/>

	<LiveRegion shown={!!(changed || added)}>
		<Alert
			tone="positive"
			title={changed ?? m.users_added({ email: added ?? '' })}
			testid="users-changed"
		/>
	</LiveRegion>
	{#if refused}
		<Alert tone="critical" title={refused} testid="form-error" />
	{/if}

	{#if link}
		<!-- shown this once; the hash alone stays in Dwello -->
		<section
			class="flex flex-col gap-4 rounded-panel border border-line bg-surface p-6"
			data-testid="users-link"
		>
			<h2 class="text-xl font-bold leading-tight text-ink" data-testid="users-link-title">
				{m.users_link_title({ email: link.email })}
			</h2>
			<code
				class="break-all rounded-control border border-line-strong bg-surface-sunken p-4 text-ink"
				data-testid="users-link-value"
			>
				{link.url}
			</code>
			<p class="text-ink">{m.users_link_help()}</p>
			<div>
				<CopyButton
					text={link.url}
					label={m.users_link_copy()}
					done={m.users_link_copied()}
					testid="users-link-copy"
				/>
			</div>
		</section>
	{/if}

	<Panel title={m.users_add_title()}>
		<form method="POST" action="?/add" class="flex flex-col gap-4" use:enhance>
			<TextInput
				id="user-email"
				name="email"
				type="email"
				label={m.users_email_label()}
				help={m.users_email_help()}
				bind:value={email}
				testid="users-email-input"
			/>
			<Select
				id="user-role"
				name="role"
				label={m.users_role_label()}
				options={roles()}
				bind:value={role}
				help={m.users_role_help()}
				testid="users-role-select"
			/>
			<div>
				<Button type="submit" variant="primary" icon="add" testid="users-add-button">
					{m.users_add_button()}
				</Button>
			</div>
		</form>
	</Panel>

	<ul class="flex flex-col gap-4" data-testid="users-list">
		{#each data.users as user (user.id)}
			<UserRow
				{user}
				self={user.email === data.self}
				last={data.lastAdministrator && user.email === data.self}
				onownchange={(change) => (ownChange = change)}
				onremove={() => (toRemove = user)}
			/>
		{/each}
	</ul>
	<p class="text-ink-muted">{m.users_new_link_help()}</p>
</div>

<ActionDialog
	bind:open={
		() => ownChange !== null,
		(open) => {
			if (!open) ownChange = null;
		}
	}
	action="?/change"
	title={ownChange?.role ? m.users_change_role() : m.users_deactivate()}
	confirmLabel={ownChange?.role ? m.users_change_role() : m.users_deactivate()}
	danger
	confirmTestid="users-confirm"
	fields={Object.fromEntries(
		Object.entries(ownChange ?? {}).filter(([, value]) => value !== undefined)
	) as Record<string, string>}
>
	<p data-testid="users-confirm-message">
		{ownChange?.role ? m.users_confirm_self_role() : m.users_confirm_self_deactivate()}
	</p>
</ActionDialog>

<ActionDialog
	bind:open={
		() => toRemove !== null,
		(open) => {
			if (!open) toRemove = null;
		}
	}
	action="?/remove"
	title={m.users_remove()}
	confirmLabel={m.users_remove()}
	danger
	confirmTestid="users-remove-confirm"
	fields={{ id: toRemove?.id ?? '', email: toRemove?.email ?? '' }}
>
	<p data-testid="users-confirm-message">{m.users_remove_confirm()}</p>
</ActionDialog>
