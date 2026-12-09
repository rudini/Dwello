<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import { formatDate } from '$lib/utils/format';
	import type { HandoverStart } from '../../../backend/src/api/handover';

	// At Einzug, the Vormieter's Übergabeprotokoll Auszug the new tenant can ask to see (Art. 256a Abs. 1 OR, #1523);
	// its title not from the document, which is in the Vormieter's language (Fachreview 1523-1 V-2)
	let { previous }: { previous: HandoverStart['previous'] } = $props();
</script>

<Panel title={m.handover_previous_title()}>
	<p class="text-ink">{m.handover_previous_hint()}</p>
	{#if previous}
		<p class="text-ink" data-testid="handover-previous">
			{m.handover_previous_found({ tenant: previous.tenant, date: formatDate(previous.createdAt) })}
		</p>
		<div>
			<Button
				href="/documents/{previous.documentId}/pdf"
				reload
				icon="document-download"
				ariaLabel={m.handover_previous_download_aria({ tenant: previous.tenant })}
				testid="handover-previous-link"
			>
				{m.handover_previous_download()}
			</Button>
		</div>
	{:else}
		<p class="text-ink" data-testid="handover-previous">{m.handover_previous_none()}</p>
	{/if}
</Panel>
