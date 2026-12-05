<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { backendMessage } from '$lib/backend-error';
	import Alert from '$lib/ui/Alert.svelte';

	// #690: a Zahlteil (of a PDF, a Mahnung) needs the address the stored IBAN's settings lack, named by the backend's
	// code (the Kontoinhaber's or the Absender's, persona Weber 690 W-1, W-2); the warning comes before the refusal and
	// leads where to enter it
	// #1527: «Absender und Konto» is the Administrators' page; a Verwalter is asked to have one complete it
	let { code, verwalter = false }: { code: string | null; verwalter?: boolean } = $props();
	// to the address the code names: the Kontoinhaber's, else the Absender's (persona Weber 690 W-7)
	const section = $derived(code === 'ACCOUNT_HOLDER_MISSING' ? 'account-holder' : 'sender');
</script>

{#if code}
	<Alert
		tone="caution"
		title={backendMessage({ code }, m.backend_creditor_address_missing())}
		testid="statement-creditor-missing"
	>
		{#if verwalter}
			<p>{m.creditor_missing_ask_admin()}</p>
		{:else}
			<a
				href="/config/sender#{section}"
				class="text-accent underline underline-offset-4 hover:text-accent-strong"
				data-testid="statement-creditor-missing-settings">{m.documents_to_settings()}</a
			>
		{/if}
	</Alert>
{/if}
