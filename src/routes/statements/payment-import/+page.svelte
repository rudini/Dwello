<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import type { ActionResult, SubmitFunction } from '@sveltejs/kit';
	import { tick } from 'svelte';
	import { addToast } from '$lib/stores';
	import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
	import Button from '$lib/ui/Button.svelte';
	import Field from '$lib/ui/Field.svelte';
	import FileInput from '$lib/ui/FileInput.svelte';
	import { focusFirstError } from '$lib/ui/focus-error';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import ImportReview from './ImportReview.svelte';

	// «Bankauszug hochladen» (#1516): the bank's file is read, the payments with a statement's QR reference are shown,
	// and recorded only with «Zahlungen übernehmen», which sends the same file again
	let review = $state<PaymentImportReview | null>(null);
	let error = $state('');
	let busy = $state(false);
	let chosenName = $state('');
	let fileInput = $state<HTMLInputElement>();
	let uploadForm = $state<HTMLFormElement>();
	let reviewHeading = $state<HTMLElement>();

	// another file makes the review of the earlier one void
	function choose() {
		chosenName = fileInput?.files?.[0]?.name ?? '';
		review = null;
		error = '';
	}

	// what a failed reading or taking over says, at the file field
	// `unanswered`: what the page says when the server gave no answer of its own; taking over may have recorded some
	// payments already (Copilot review of #1536)
	async function failed(
		result: ActionResult,
		unanswered = m.backend_bank_statement_import_failed()
	) {
		review = null;
		error = result.type === 'failure' ? String(result.data?.error) : unanswered;
		await tick();
		focusFirstError(uploadForm);
	}

	async function read(result: ActionResult) {
		if (result.type !== 'success') return failed(result);
		review = result.data?.review as PaymentImportReview;
		await tick();
		reviewHeading?.focus();
	}

	// how many were taken over and ignored, without a part of none; with a part payment, that the statement stays open
	// (fach-review 1517-1 V-8)
	const count = (n: unknown, one: string, many: (count: number) => string) =>
		n === 1 ? one : Number(n) ? many(Number(n)) : '';
	const takenOverText = ({ recorded, ignored, part }: Record<string, unknown>) =>
		[
			count(recorded, m.statements_import_result_one(), (n) =>
				m.statements_import_result_many({ count: n })
			),
			count(ignored, m.statements_import_result_ignored_one(), (n) =>
				m.statements_import_result_ignored_many({ count: n })
			),
			part ? m.statements_import_result_part() : ''
		]
			.join(' ')
			.trim();

	// taken over: back to the statements list, which says how many (fach-review 1516-1 V-7)
	async function tookOver(result: ActionResult) {
		if (result.type !== 'success') return failed(result, m.statements_import_confirm_failed());
		addToast('success', takenOverText(result.data ?? {}));
		await goto('/statements');
	}

	const submit: SubmitFunction = ({ action }) => {
		busy = true;
		error = '';
		const answer = action.search === '?/confirm' ? tookOver : read;
		return async ({ result }) => {
			busy = false;
			await answer(result);
		};
	};
</script>

<svelte:head>
	<title>{m.statements_import_title()} - Dwello</title>
</svelte:head>

<div class="flex flex-col gap-8" data-testid="payment-import-page">
	<PageHeader
		title={m.statements_import_title()}
		purpose={m.statements_import_purpose()}
		trail={[{ href: '/statements', label: m.nav_statements() }]}
	/>

	<form
		method="POST"
		action="?/read"
		enctype="multipart/form-data"
		class="flex flex-col gap-8"
		bind:this={uploadForm}
		use:enhance={submit}
	>
		<div class="flex flex-col gap-4">
			<Field
				id="payment-import-file"
				label={m.statements_import_file_label()}
				help={m.statements_import_file_help()}
				error={error || undefined}
			>
				{#snippet children(control)}
					<FileInput
						bind:input={fileInput}
						{control}
						name="file"
						accept=".xml,.zip,application/xml,text/xml,application/zip"
						choose={m.statements_import_file_choose()}
						chosen={chosenName || m.statements_import_file_none()}
						onchange={choose}
						disabled={busy}
						testid="payment-import-file"
					/>
				{/snippet}
			</Field>
			<div>
				<Button
					type="submit"
					variant={review?.proposals.length || review?.unassigned.length ? 'secondary' : 'primary'}
					busy={busy && !review}
					disabled={busy}
					testid="payment-import-read-button"
				>
					{m.statements_import_read()}
				</Button>
			</div>
		</div>

		{#if review}
			<ImportReview {review} {busy} bind:heading={reviewHeading} />
		{/if}
	</form>
</div>
