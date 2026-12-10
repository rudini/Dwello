<script lang="ts" module>
	/** How the statement went out, from its own Dokument (#449) */
	export type Delivery = { id?: string; channel: 'email' | 'letter' | null; recipient: string | null; sentAt: string | null };
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import type { PaymentReset } from '$lib/types';
	import { formatCurrency, formatDate, formatDateTime } from '$lib/utils/format';

	// When the statement and its PDF were made, sent (its date, from which the deadline runs) and paid
	let {
		createdAt,
		pdfGeneratedAt,
		sentOn,
		paidOn,
		paymentResets = [],
		payments = [],
		refund = false,
		correctionDeclinedOn,
		delivery = null,
		resent = [],
		newPdfMadeAt = null,
		pdfBeforeChange = []
	}: {
		createdAt?: string | null;
		pdfGeneratedAt?: string | null;
		sentOn?: string | null;
		paidOn?: string | null;
		paymentResets?: PaymentReset[]; // payments taken back (#92)
		payments?: { date: string; amount: number; fromBank?: boolean }[]; // recorded payments, part payments too (#959)
		refund?: boolean; // a negative Saldo: its part payments are refunds
		correctionDeclinedOn?: string | null; // «Nicht berichtigen» (#454)
		delivery?: Delivery | null; // without a Dokument (before #449, or no PDF) only «Versendet»
		resent?: { id: string; newPdf: boolean; sentAt: string | null; createdAt?: string }[]; // again by letter (#534), a new PDF (#968)
		newPdfMadeAt?: string | null; // the new PDF still to send (#968)
		pdfBeforeChange?: { id: string; madeAt: string }[]; // sent without a Dokument: the PDFs a change discarded (#969)
	} = $props();

	// the way it went: by letter on the statement date, by e-mail to the address at its hour (#449, #404 point 7)
	const sent = $derived(
		delivery?.channel === 'email'
			? {
					label: delivery.recipient
						? m.statements_history_sent_email_to({ email: delivery.recipient })
						: m.statements_history_sent_email(),
					date: delivery.sentAt ? formatDateTime(delivery.sentAt) : sentOn && formatDate(sentOn)
				}
			: {
					label: delivery?.channel === 'letter' ? m.statements_history_sent_letter() : m.statements_status_sent(),
					// its own day: the statement date moves with a redelivery (#534)
					date: delivery?.sentAt ? formatDate(delivery.sentAt) : sentOn && formatDate(sentOn)
				}
	);
	// each later sending on its day; the PDF the tenant got last is the one to show (#965)
	// a new PDF first with the time it was made, when the change was saved (Persona Dr. Weber 534-2 P-1)
	const madeRow = (at: string | null | undefined) => ({ label: m.statements_history_new_pdf(), date: at && formatDateTime(at) });
	const later = $derived(
		resent.flatMap((sending) => [
			...(sending.newPdf ? [madeRow(sending.createdAt)] : []),
			{
				label: sending.newPdf ? m.statements_history_new_pdf_sent_letter() : m.statements_history_redelivered_letter(),
				date: sending.sentAt && formatDate(sending.sentAt)
			}
		])
	);
	const lastSent = $derived(resent.at(-1)?.sentAt ?? delivery?.sentAt);
	const sentPdfId = $derived(resent.at(-1)?.id ?? delivery?.id);

	// a PDF made after the last sending is a new one: the sent one stays as its Dokument (#524, Fachreview 524-1 V-3;
	// glossary «Versendetes PDF», «neues PDF», #965)
	const newPdf = $derived(!newPdfMadeAt && !!pdfGeneratedAt && !!lastSent && pdfGeneratedAt > lastSent);
	// the PDF of the first sending was made then: it stays in the Verlauf when a change discards it (534-2 P-1)
	// a PDF made after it never takes its place (Code-Review 534close-1 C-1)
	// #969 (Fachreview 969-1 V-2): sent without a Dokument, the first kept copy is the PDF made before; each later
	// one and the current PDF are new ones, after «Versendet»; the Verlauf only grows (#968)
	// the copies stay to download also once a redelivery gave it a Dokument (Code-Review 969-1 C-2); its rows only without one
	const kept = $derived(pdfBeforeChange);
	const rowsOfKept = $derived(delivery ? [] : kept);
	const firstPdfAt = $derived(
		rowsOfKept[0]?.madeAt ??
			(delivery?.sentAt && (!pdfGeneratedAt || pdfGeneratedAt > delivery.sentAt)
				? delivery.sentAt
				: pdfGeneratedAt)
	);
	const afterKept = $derived(
		rowsOfKept.length
			? [
					...rowsOfKept.slice(1).map((copy) => madeRow(copy.madeAt)),
					...(pdfGeneratedAt ? [madeRow(pdfGeneratedAt)] : [])
				]
			: []
	);
	const pdfRow = $derived({ label: m.statements_pdf_created(), date: firstPdfAt && formatDateTime(firstPdfAt) });
	const newPdfRow = $derived(madeRow(pdfGeneratedAt));
	// #999 (#959 Regel 1, Fachreview 999-1 M-1): each part payment; the one that reached the Saldo after parts too
	const chf = (amount: number) => formatCurrency(Math.abs(amount));
	const paymentRows = $derived(
		payments.map((payment, index) => {
			const label =
				paidOn && index === payments.length - 1
					? (refund ? m.statements_history_refund : m.statements_history_payment)({ amount: chf(payment.amount) })
					: refund
						? m.statements_history_part_refund({ amount: chf(payment.amount) })
						: m.statements_history_part_payment({ amount: chf(payment.amount) });
			// #1591: where a payment came from a bank statement, the entry says so
			return { label: payment.fromBank ? m.statements_history_from_bank({ entry: label }) : label, date: formatDate(payment.date) };
		})
	);
	// with its amount since #959; a payment recorded before has none (#999, Fachreview 999-1 V-1 A)
	const resetLabel = ({ paidDate, paidAmount, part }: PaymentReset) => {
		const date = paidDate ? formatDate(paidDate) : '–';
		if (paidAmount === null) return m.statements_history_payment_reset({ date });
		const values = { date, amount: chf(paidAmount) };
		return part
			? m.statements_history_part_payment_reset(values)
			: m.statements_history_payment_reset_amount(values);
	};
	const dates = $derived(
		[
			{ label: m.statements_history_created(), date: createdAt && formatDateTime(createdAt) },
			pdfRow,
			{ label: sent.label, date: sentOn && sent.date },
			...later,
			...afterKept,
			...(newPdf ? [newPdfRow] : []),
			...(newPdfMadeAt ? [madeRow(newPdfMadeAt)] : []),
			...paymentRows,
			...paymentResets.map((reset) => ({
				label: resetLabel(reset),
				date: formatDate(reset.resetOn)
			})),
			{ label: m.statements_status_paid(), date: paidOn && formatDate(paidOn) },
			{
				label: m.statements_history_correction_declined(),
				date: correctionDeclinedOn && formatDate(correctionDeclinedOn)
			}
		].filter((row) => row.date)
	);
</script>

{#if dates.length}
	<Panel title={m.statements_history()} level={2}>
		<dl class="flex flex-col gap-2">
			{#each dates as row, index (index)}
				<div class="flex justify-between gap-4">
					<!-- a long entry (an e-mail address) wraps its words, never its date (#1089) -->
					<dt class="min-w-0 text-ink-muted wrap-anywhere">{row.label}</dt>
					<dd class="shrink-0 text-ink whitespace-nowrap">{row.date}</dd>
				</div>
			{/each}
		</dl>
		{#each kept as copy (copy.id)}
			<div>
				<Button
					variant="secondary"
					href="/documents/{copy.id}/pdf"
					icon="document-download"
					testid="statement-history-pdf-before-change"
					>{kept.length > 1
						? m.statements_history_pdf_before_change_download_on({ date: formatDateTime(copy.madeAt) })
						: m.statements_history_pdf_before_change_download()}</Button
				>
			</div>
		{/each}
		{#if kept.length}<p class="text-ink-muted">
				{m.statements_history_pdf_before_change_hint()}
			</p>{/if}
		{#if sentPdfId}
			<div>
				<Button
					variant="secondary"
					href="/documents/{sentPdfId}/pdf"
					icon="document-download"
					testid="statement-history-sent-pdf">{m.statements_history_sent_pdf()}</Button
				>
			</div>
		{/if}
	</Panel>
{/if}
