<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { getXsrfTokenFromCookie } from '$lib/api';
	import { mobileNavOpen, openMobileNav } from '$lib/stores/navigation';
	import Alert from '$lib/ui/Alert.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import IconButton from '$lib/ui/IconButton.svelte';
	import LanguageSwitcher from '$lib/ui/LanguageSwitcher.svelte';
	import type { User } from '$lib/stores';
	import { browserStorage, claimDrafts, clearAllDrafts, leaveGuard } from '$lib/wizard-draft';
	import { isMenuKey, moveInMenu } from '$lib/menu-keys';
	import { flushSync } from 'svelte';

	let { user }: { user: User | null } = $props();

	// drafts of another user, whose session ended without «Abmelden», go before the page below reads them
	$effect.pre(() => {
		if (user) claimDrafts(browserStorage(), user.sub);
	});

	let menuOpen = $state(false);
	// #1434: the session stays, so the landlord must not land on the sign-in page; the message belongs to its page
	let logoutRefusedOn = $state<string>();
	$effect(() => {
		if ($page.url.pathname !== logoutRefusedOn) logoutRefusedOn = undefined;
	});
	let menuButton = $state<HTMLButtonElement>();
	const displayName = $derived(user?.name || user?.email || '');

	let menu = $state<HTMLElement>();

	// #656: arrow keys, Home and End like the language choice; from the closed button they open the menu
	function move(event: KeyboardEvent) {
		if (!isMenuKey(event)) return;
		event.preventDefault();
		if (!menuOpen) {
			menuOpen = true;
			flushSync();
		}
		moveInMenu(event, [...(menu?.querySelectorAll<HTMLElement>('a, button') ?? [])]);
	}

	function closeMenu() {
		menuOpen = false;
		menuButton?.focus();
	}

	async function logout() {
		if (leaveGuard.ask && !(await leaveGuard.ask())) return; // unsaved changes ask first (#668)
		clearAllDrafts(browserStorage()); // no personal data stays in the browser
		try {
			const xsrfToken = getXsrfTokenFromCookie();
			const response = await fetch('/auth/logout', {
				method: 'POST',
				headers: xsrfToken ? { 'X-XSRF-TOKEN': xsrfToken } : {}
			});
			if (response.status === 403) {
				closeMenu();
				logoutRefusedOn = $page.url.pathname;
				return;
			}
			await goto('/login');
		} catch (error) {
			console.error('Logout failed:', error);
			window.location.href = '/login'; // leave anyway
		}
	}
</script>

<svelte:window onkeydown={(event) => menuOpen && event.key === 'Escape' && closeMenu()} />

<header class="sticky top-0 z-30 border-b border-line bg-surface">
	<div class="flex h-16 items-center justify-between gap-4 px-4 lg:px-6">
		<div class="flex items-center gap-2">
			<span class="md:hidden">
				<IconButton
					icon="menu"
					label={m.nav_open_menu()}
					onclick={openMobileNav}
					expanded={$mobileNavOpen}
					testid="mobile-menu-button"
				/>
			</span>
			<a
				href="/dashboard"
				class="flex min-h-12 items-center gap-2 rounded-control px-2"
				data-testid="header-logo"
			>
				<span class="text-accent"><Icon name="home" size={24} /></span>
				<span class="text-xl font-bold text-ink">Dwello</span>
			</a>
		</div>

		<div class="flex items-center gap-2">
			<!-- where space runs short (below 768 px) the language choice stands in the menu (#657) -->
			<div class="hidden md:block"><LanguageSwitcher /></div>
			{#if user}
				<div
					class="relative"
					onfocusout={(event) => {
						if (!event.currentTarget.contains(event.relatedTarget as Node | null)) menuOpen = false;
					}}
				>
					<button
						bind:this={menuButton}
						type="button"
						onclick={() => (menuOpen = !menuOpen)}
						aria-expanded={menuOpen}
						aria-controls="user-menu"
						onkeydown={move}
						class="flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-control px-2 text-ink hover:bg-sunken"
						data-testid="user-menu-button"
					>
						<Icon name="user" size={24} />
						<span class="hidden max-w-64 truncate md:inline" data-testid="user-name"
							>{displayName}</span
						>
						<span class="sr-only">{m.header_user_menu()}</span>
					</button>

					{#if menuOpen}
						<button
							type="button"
							class="fixed inset-0 z-10 cursor-default"
							tabindex="-1"
							aria-hidden="true"
							onclick={() => (menuOpen = false)}
						></button>
						<div
							bind:this={menu}
							id="user-menu"
							data-testid="user-menu"
							class="absolute right-0 z-20 mt-2 flex w-64 flex-col rounded-panel border border-line bg-surface py-2 shadow-raised"
						>
							<p class="truncate px-4 py-2 text-ink-muted">{user.email}</p>
							<a
								href="/config"
								onclick={() => (menuOpen = false)}
								onkeydown={move}
								class="flex min-h-12 items-center gap-2 px-4 text-ink hover:bg-sunken"
								data-testid="user-menu-settings"
							>
								<Icon name="settings" />
								{m.nav_settings()}
							</a>
							<button
								type="button"
								onclick={logout}
								onkeydown={move}
								class="flex min-h-12 items-center gap-2 px-4 text-left text-critical hover:bg-critical-soft"
								data-testid="logout-button"
							>
								<Icon name="arrow-back" />
								{m.header_logout()}
							</button>
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</div>
	{#if logoutRefusedOn}
		<div class="px-4 pb-4 lg:px-6">
			<Alert tone="critical" title={m.header_logout_refused()} testid="logout-error" />
		</div>
	{/if}
</header>
