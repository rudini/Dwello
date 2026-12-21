<script lang="ts">
	import { stayOnPage } from '$lib/ui/dialog-submit';
	import { enhance } from '$app/forms';
	import { m } from '$lib/paraglide/messages';
	import Alert from '$lib/ui/Alert.svelte';
	import Button from '$lib/ui/Button.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';
	import type { ActionData, PageData } from './$types';

	// #1527: the page of an Einladungslink: the person sets the password of the address an Administrator added, and is
	// signed in; a refusal says why above the form
	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>{m.invite_title()} - Dwello</title>
</svelte:head>

<div class="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-12">
	<PageHeader
		title={m.invite_title()}
		purpose={data.email ? m.invite_text({ email: data.email }) : undefined}
	/>
	{#if data.invalid}
		<Alert tone="critical" title={data.invalid} testid="invite-invalid" />
		<!-- who already set a password signs in (personas Anna P-5, Dr. Weber P-3) -->
		<div>
			<Button href="/login" testid="invite-sign-in">{m.invite_sign_in()}</Button>
		</div>
	{:else}
		{#if form?.error}
			<Alert tone="critical" title={form.error} testid="invite-error" />
		{/if}
		<form method="POST" class="flex flex-col gap-4" use:enhance={stayOnPage}>
			<!-- the address for the browser's password manager -->
			<input type="hidden" name="username" autocomplete="username" value={data.email} />
			<TextInput
				id="invite-password"
				name="password"
				type="password"
				label={m.invite_password_label()}
				help={m.invite_password_help()}
				autocomplete="new-password"
				testid="invite-password-input"
			/>
			<TextInput
				id="invite-password-repeat"
				name="repeat"
				type="password"
				label={m.invite_password_repeat()}
				autocomplete="new-password"
				testid="invite-repeat-input"
			/>
			<Button type="submit" variant="primary" full testid="invite-submit">
				{m.invite_submit()}
			</Button>
		</form>
	{/if}
</div>
