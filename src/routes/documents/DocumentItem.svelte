<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { Snippet } from 'svelte';
	import DeliveryFailure from './DeliveryFailure.svelte';
	import { documentStatus } from '$lib/document-status';
	import type { StatementDocument } from '$lib/types';
	import Badge from '$lib/ui/Badge.svelte';
	import Button from '$lib/ui/Button.svelte';
	import { row } from '$lib/ui/ResultList.svelte';
	import { formatDate, formatTime } from '$lib/utils/format';

	// One stored letter: what, to whom, when, how it travels and whether it still has to be sent; or an uploaded file
	let {
		document,
		showTenant = false,
		children
	}: { document: StatementDocument; showTenant?: boolean; children?: Snippet } = $props();

	const heading = $derived(
		document.statementNumber ? `${document.title} · ${document.statementNumber}` : document.title
	);
	const channel = $derived(
		document.channel === 'email' ? m.tenants_document_by_email() : m.tenants_document_by_letter()
	);
	const date = $derived(formatDate(document.createdAt));
	const upload = $derived(document.type === 'upload'); // no channel, no Versandstatus
	// two uploads of the same file differ in their time; the row names the file (#677)
	const uploaded = $derived({
		date,
		time: formatTime(new Date(document.createdAt)),
		file: document.fileName
	});
	// a PDF kept before a change (#969) has no way and no Versandstatus (Fachreview 969-1 V-1); the tenant's name is
	// the link to the tenant, wherever the language puts it (#677)
	// an Übergabeprotokoll Dwello made (#1521): created, not uploaded, without its file (Fachreview 1521-1 V-4)
	const handover = $derived({ date, time: uploaded.time });
	const name = '\u0000';
	const created = $derived.by(() => {
		if (upload && document.handover)
			return showTenant
				? m.documents_handover_created_to({ name, ...handover })
				: m.documents_handover_created(handover);
		if (upload)
			return showTenant
				? m.documents_uploaded_to({ name, ...uploaded })
				: m.documents_uploaded(uploaded);
		if (!document.status)
			return showTenant
				? m.documents_pdf_before_change_made_to({ name, date })
				: m.documents_pdf_before_change_made({ date });
		return showTenant
			? m.documents_created_to({ name, date, channel })
			: m.documents_created({ date, channel });
	});
	const [before, after = ''] = $derived(created.split('\u0000'));
	const status = $derived(documentStatus(document));
</script>

<!-- #1646: the row every list shares: what and for whom, the Versandstatus in its place, then the actions -->
<li class={row.plain} data-testid="document-row">
	<div class={row.name}>
		<p class="font-semibold text-ink">{heading}</p>
		<p class="text-ink-muted">
			{before}{#if showTenant}<a
					href="/tenants/{document.tenantId}"
					class="font-semibold text-accent underline underline-offset-4 hover:text-accent-strong"
					data-testid="document-tenant-link">{document.tenantName}</a
				>{after}{/if}
		</p>
		<!-- only a sent reminder: one still to send gets its Zahlungsfrist the day it is marked sent, when Dwello remakes it
		(#545, persona weber-545 P-1); one that no longer goes out has none (Fachreview N-7) -->
		{#if document.paymentDeadline && document.status === 'sent'}
			<p class="text-ink-muted">
				{m.documents_payment_deadline({ date: formatDate(document.paymentDeadline) })}
			</p>
		{/if}
		<!-- the list of every tenant's documents is «Dokumente» itself -->
		{#if document.deliveryError}<DeliveryFailure {document} documentsLink={!showTenant} />{/if}
	</div>
	<!-- without a Versandstatus the column stays, so the actions stand where they do in the other rows -->
	<div class={row.status}>
		{#if document.status}
			<Badge tone={status.tone} label={status.label} testid="document-status" />
		{/if}
	</div>
	<div class={row.action}>
		{@render children?.()}
		<Button
			href="/documents/{document.id}/pdf"
			reload
			icon="document-download"
			ariaLabel={upload
				? m.documents_download_file_aria({ title: heading })
				: m.documents_download_aria({ title: heading })}
			testid="document-pdf-link">{upload ? m.documents_download_file() : m.documents_download()}</Button
		>
	</div>
</li>
