<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import { tick, untrack } from 'svelte';
	import { addToast } from '$lib/stores';
	import Alert from '$lib/ui/Alert.svelte';
	import Button from '$lib/ui/Button.svelte';
	import Field from '$lib/ui/Field.svelte';
	import { focusFirstError } from '$lib/ui/focus-error';
	import FileInput from '$lib/ui/FileInput.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';
	import type { StatementDocument } from '$lib/types';
	import { formatDate } from '$lib/utils/format';

	// Adds a file to the tenant: PDF, JPG or PNG up to 10 MB with a title; a refusal shows at its field
	let {
		form,
		demo = false,
		uploads = []
	}: {
		form?: { title?: string; uploadError?: string; titleError?: string } | null;
		demo?: boolean;
		uploads?: StatementDocument[]; // this tenant's, to say that a file of the same name is already there (#677)
	} = $props();

	const MAX_MEGABYTES = 10; // as the backend counts them: 10 × 1024 × 1024 bytes
	const MAX_BYTES = MAX_MEGABYTES * 1024 * 1024;

	// a refusal comes with the title that was sent; a request that failed keeps what the form holds
	let title = $state(untrack(() => form?.title ?? ''));
	let failed = $state<string>();
	let uploading = $state(false); // also locks file and title: a change then would not be sent (#1262)
	let uploadForm = $state<HTMLFormElement>();

	let unanswered = $state(false);
	let chosenName = $state(''); // the file chosen, said beside its button: the browser's own speaks its language (#489)
	let fileInput = $state<HTMLInputElement>();
	const chosen = $derived(chosenName || m.tenants_document_file_none());
	const choose = () => (chosenName = fileInput?.files?.[0]?.name ?? '');
	// only a hint, a new version is legitimate; of several, the newest (#677, Fachreview V-2)
	const earlier = $derived(
		uploads
			.filter((d) => chosenName && d.fileName === chosenName)
			.reduce<StatementDocument | undefined>(
				(a, d) => (a && a.createdAt > d.createdAt ? a : d),
				undefined
			)
	);
	const duplicate = $derived(
		earlier && {
			text: m.tenants_document_file_duplicate({
				file: chosenName,
				date: formatDate(earlier.createdAt),
				title: earlier.title
			}),
			testid: 'tenant-document-file-duplicate'
		}
	);

	const focusSend = () => uploadForm?.querySelector<HTMLElement>('button[type="submit"]')?.focus();

	async function notAnswered() {
		unanswered = true;
		await tick();
		focusSend();
	}

	async function uploaded(title_: string) {
		uploadForm?.reset();
		title = '';
		addToast('success', m.tenants_document_uploaded_toast({ title: title_ }));
		await tick();
		uploadForm?.querySelector<HTMLElement>('input[type="file"]')?.focus();
	}

	// Checks the size before sending; then hands the answer to the form
	const submit: SubmitFunction = ({ formData, cancel }) => {
		failed = undefined;
		unanswered = false;
		// a file over the limit would only reach the server to be refused, or not at all (BODY_SIZE_LIMIT)
		if (((formData.get('file') as File | null)?.size ?? 0) > MAX_BYTES) {
			failed = m.backend_document_too_large({ megabytes: MAX_MEGABYTES });
			focusFirstError(uploadForm);
			return cancel();
		}
		focusSend(); // sent with Enter in a field: the focus would go with the field it locks (code review 1262 C-1)
		uploading = true;
		return async ({ result, update }) => {
			uploading = false;
			// the page could not answer: nothing was saved, the form keeps what was entered, and «Dokument hochladen»
			// sends it again (an alert, not an error of the file)
			if (result.type === 'error') return notAnswered();
			// before the refreshed uploads hold the new document: its own file is no earlier one (code review C-6)
			if (result.type === 'success') chosenName = '';
			await update({ navigate: false, reset: false });
			if (result.type === 'success') uploaded(String(result.data?.uploaded));
			// a refusal is read out at its field; after saving the focus stays at the form, below the new document
			else focusFirstError(uploadForm);
		};
	};
</script>

<form
	method="POST"
	action="?/upload"
	enctype="multipart/form-data"
	class="flex flex-col gap-4 border-t border-line pt-6"
	data-testid="tenant-document-upload"
	bind:this={uploadForm}
	use:enhance={submit}
>
	<h3 class="font-semibold text-ink">{m.tenants_document_upload_heading()}</h3>
	{#if demo}
		<Alert tone="caution" title={m.demo_notice_title()} testid="tenant-document-demo">
			<p>{m.tenants_document_demo()}</p>
		</Alert>
	{/if}
	<Field
		id="tenant-document-file"
		label={m.tenants_document_file_label()}
		help={m.tenants_document_file_help()}
		error={failed ?? form?.uploadError}
		note={duplicate}
	>
		{#snippet children(control)}
			<FileInput
				bind:input={fileInput}
				{control}
				name="file"
				choose={m.tenants_document_file_choose()}
				{chosen}
				onchange={choose}
				disabled={uploading}
				testid="tenant-document-file"
			/>
		{/snippet}
	</Field>
	<!-- the hint shows while the focus is on the field: announced, not only in its description (persona Sven S-2) -->
	<p role="status" class="sr-only" data-testid="tenant-document-file-duplicate-status">
		{duplicate?.text ?? ''}
	</p>
	<TextInput
		id="tenant-document-title"
		name="title"
		label={m.tenants_document_title_label()}
		help={m.tenants_document_title_help()}
		optional
		error={form?.titleError}
		bind:value={title}
		disabled={uploading}
		testid="tenant-document-title-input"
	/>
	{#if unanswered}
		<Alert tone="critical" title={m.ui_action_failed()} testid="form-error">
			<p>{m.tenants_document_upload_failed()}</p>
		</Alert>
	{/if}
	<div>
		<Button
			type="submit"
			icon="add"
			busy={uploading}
			describedby={uploading ? 'tenant-document-upload-busy-note' : undefined}
			testid="tenant-document-upload-button">{m.tenants_document_upload()}</Button
		>
		<!-- why file and title are locked, and until when; a live region before its text, so it is announced, and the
		     busy button's description, heard again with the focus (#1290, persona Sven P-1) -->
		<p
			id="tenant-document-upload-busy-note"
			role="status"
			class={uploading ? 'mt-2' : ''}
			data-testid="tenant-document-upload-busy-note"
		>
			{uploading ? m.tenants_document_upload_busy_note() : ''}
		</p>
	</div>
</form>
