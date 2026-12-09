<script lang="ts">
	import { m } from '$lib/paraglide/messages';

	// Who paid and the message, as far as the bank gives them (#1517, fach-review 1517-1 V-5): for a credit not
	// assigned, and for a proposal found by amount and name (`byName`) with the hint to check them; a proposal by its QR
	// reference shows none
	let { payer, text, byName }: { payer: string | null; text: string | null; byName?: boolean } =
		$props();
</script>

{#if byName !== false}
	{#if payer}
		<span class="text-ink">{m.statements_import_credit_payer({ payer })}</span>
	{/if}
	{#if text}
		<span class="text-ink">{m.statements_import_credit_text({ text })}</span>
	{/if}
{/if}
{#if byName}
	<span class="text-ink">{m.statements_import_row_by_name()}</span>
{/if}
