<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import DeliveryFailure from '../../documents/DeliveryFailure.svelte';
	import { documentStatus } from '$lib/document-status';
	import type { StatementDocument } from '$lib/types';
	import Badge from '$lib/ui/Badge.svelte';
	import Button from '$lib/ui/Button.svelte';
	import { row } from '$lib/ui/ResultList.svelte';
	import { formatDate, formatTime } from '$lib/utils/format';

	// A letter with its date, way and Versandstatus, or an uploaded file with its date, time and file name (#677), which
	// can be deleted
	let { document, ondelete }: { document: StatementDocument; ondelete: () => void } = $props();

	const upload = $derived(document.type === 'upload');
	const heading = (d: StatementDocument) =>
		[d.title, d.statementNumber].filter(Boolean).join(' · ');
	// a PDF kept before a change (#969) has no way and no Versandstatus: only when it was made (Fachreview 969-1 V-1)
	// an Übergabeprotokoll Dwello made (#1521): created, not uploaded (Fachreview 1521-1 V-4)
	const details = (d: StatementDocument) =>
		d.handover
			? m.documents_handover_created({
					date: formatDate(d.createdAt),
					time: formatTime(new Date(d.createdAt))
				})
			: d.type === 'upload'
				? m.documents_uploaded({
						date: formatDate(d.createdAt),
						time: formatTime(new Date(d.createdAt)),
						file: d.fileName
					})
				: !d.status
					? m.documents_pdf_before_change_made({ date: formatDate(d.createdAt) })
					: `${formatDate(d.createdAt)} · ${d.channel === 'email' ? m.tenants_document_by_email() : m.tenants_document_by_letter()}`;

	const status = $derived(document.status ? documentStatus(document) : null);
	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<!-- #1646: the row every list shares; the Versandstatus stands in the place of the status, as on «Dokumente» -->
<li class={row.plain} data-testid="document-row">
	<div class={row.name}>
		<p class="font-semibold text-ink">{heading(document)}</p>
		<p class="text-ink-muted">{details(document)}</p>
		<!-- on the tenant's own page: no way to the tenant -->
		{#if document.deliveryError}<DeliveryFailure {document} tenantLink={false} />{/if}
	</div>
	<div class={row.status}>
		{#if status}<Badge tone={status.tone} label={status.label} testid="document-status" />{/if}
	</div>
	<div class={row.action}>
		<Button
			href="/documents/{document.id}/pdf"
			reload
			icon="document-download"
			ariaLabel={upload
				? m.documents_download_file_aria({ title: heading(document) })
				: m.documents_download_aria({ title: heading(document) })}
			testid="document-pdf-link">{upload ? m.documents_download_file() : m.documents_download()}</Button
		>
		{#if !viewer()}
			{#if upload}
				<Button
					variant="danger-ghost"
					icon="delete"
					ariaLabel={m.tenants_document_delete_aria({ title: document.title })}
					onclick={ondelete}
					testid="document-delete-button">{m.tenants_document_delete()}</Button
				>
			{/if}
		{/if}
	</div>
</li>
