<script lang="ts">
	import { enhance } from '$app/forms';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';
	import Select from '$lib/ui/Select.svelte';

	type User = { id: string; email: string; role: string; active: boolean };
	type OwnChange = { id: string; role?: string; active?: string };

	// #1527: one user of the page «Benutzer» with what an Administrator may change; `last`: the signed-in Administrator
	// is the only active one and keeps the role. A change to oneself that cannot be taken back goes to `onownchange`,
	// which asks first; removing (only a deactivated user, #1533) to `onremove`
	let {
		user,
		self,
		last,
		onownchange,
		onremove
	}: {
		user: User;
		self: boolean;
		last: boolean;
		onownchange: (change: OwnChange) => void;
		onremove: () => void;
	} = $props();

	const roles = () => [
		{ value: 'manager', label: m.role_verwalter() },
		{ value: 'administrator', label: m.role_administrator() }
	];
	const roleName = $derived(
		user.role === 'administrator' ? m.role_administrator() : m.role_verwalter()
	);
	const status = $derived(user.active ? m.state_active() : m.state_inactive());
	let chosen = $state<string | null>(null);
	const choice = $derived(chosen ?? user.role);
	const givesUpRole = $derived(self && choice === 'manager' && user.role === 'administrator');
	const deactivatesSelf = $derived(self && user.active);

	// SvelteKit puts the focus on the page after the action (personas Sven, Helga, Marco): back to the pressed button,
	// or to the new Einladungslink at the top of the page; no reset, which showed the former role in the choice
	const refocus =
		(to: () => HTMLElement | null | undefined) =>
		async ({ update }: { update: (options: { reset: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			to()?.focus();
		};
	const linkTitle = () => document.querySelector<HTMLElement>('[data-testid="users-link-title"]');
</script>

<li
	class="flex flex-col gap-4 rounded-panel border border-line bg-surface p-6"
	data-testid="user-row"
>
	<dl class="grid gap-2 md:grid-cols-3">
		<div>
			<dt class="text-ink-muted">{m.users_col_email()}</dt>
			<dd class="break-all font-semibold text-ink" data-testid="user-email">{user.email}</dd>
		</div>
		<div>
			<dt class="text-ink-muted">{m.users_col_role()}</dt>
			<dd class="text-ink" data-testid="user-role">{roleName}</dd>
		</div>
		<div>
			<dt class="text-ink-muted">{m.users_col_state()}</dt>
			<dd class="text-ink" data-testid="user-status">{status}</dd>
		</div>
	</dl>
	{#if last}
		<p class="text-ink" data-testid="user-last-admin">{m.users_last_admin()}</p>
	{:else}
		<div class="flex flex-wrap items-end gap-4">
			<form
				method="POST"
				action="?/change"
				class="flex flex-wrap items-end gap-4"
				use:enhance={({ cancel, submitter }) => {
					if (!givesUpRole) return refocus(() => submitter as HTMLElement | null);
					cancel();
					onownchange({ id: user.id, role: 'manager' });
				}}
			>
				<input type="hidden" name="id" value={user.id} />
				<Select
					id="role-{user.id}"
					name="role"
					label={m.users_role_of({ email: user.email })}
					options={roles()}
					bind:value={() => choice, (value) => (chosen = value)}
					testid="user-role-select"
				/>
				<Button type="submit" testid="user-change-role">{m.users_change_role()}</Button>
			</form>
			<form
				method="POST"
				action="?/change"
				use:enhance={({ cancel, submitter }) => {
					if (!deactivatesSelf) return refocus(() => submitter as HTMLElement | null);
					cancel();
					onownchange({ id: user.id, active: 'false' });
				}}
			>
				<input type="hidden" name="id" value={user.id} />
				<input type="hidden" name="active" value={user.active ? 'false' : 'true'} />
				<Button type="submit" testid="user-toggle-active">
					{user.active ? m.users_deactivate() : m.users_activate()}
				</Button>
			</form>
			<!-- a deactivated user's link would fail when opened (Fachreview 1527-2 V-17) -->
			{#if user.active}
				<form method="POST" action="?/link" use:enhance={() => refocus(linkTitle)}>
					<input type="hidden" name="id" value={user.id} />
					<Button type="submit" testid="user-new-link">{m.users_new_link()}</Button>
				</form>
			{:else}
				<Button icon="delete" onclick={onremove} testid="user-remove">{m.users_remove()}</Button>
			{/if}
		</div>
	{/if}
</li>
