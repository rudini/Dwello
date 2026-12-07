<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import type { StatementWithDetails } from '$lib/types';
	import Button from '$lib/ui/Button.svelte';
	import FormDialog from './FormDialog.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import type { SplitKeyHint } from '$lib/types';
	import SplitKeysHint from '../SplitKeysHint.svelte';

	// Edit, recalculate (#338), correct (#120) or delete, as far as the status allows; a replaced statement stays as it was: no card
	let {
		statement,
		oncorrect,
		ondelete,
		recalculating = $bindable(false), // also opened from the send dialog of a draft that is not current (#547)
		splitKeys
	}: {
		statement: StatementWithDetails;
		oncorrect: () => void;
		ondelete: () => void;
		recalculating?: boolean;
		splitKeys: SplitKeyHint[]; // #528: what the recalculation would bill in a line of its own
	} = $props();
	let redelivering = $state(false);

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<!-- what the statement allows the backend decides (#788) -->
{#if statement.editable && !viewer()}
	<Panel title={m.statements_more_actions()}>
		<div class="flex flex-col gap-4">
			<Button href="/statements/{statement.id}/edit" icon="edit" testid="statement-edit-button"
				>{m.statements_edit_button()}</Button
			>
			{#if statement.correctable}
				<Button icon="edit" onclick={oncorrect} testid="statement-correct-button"
					>{m.statements_correct()}</Button
				>
				<!-- #534: a sent statement that did not reach the tenant goes again by letter, dated today -->
				{#if statement.redeliverable}
					<Button icon="mail" onclick={() => (redelivering = true)} testid="statement-redeliver-button"
						>{m.statements_redeliver()}</Button
					>
				{/if}
			{:else}
				<!-- #338: a draft is calculated again from the invoices as they are now, with the same number -->
				<Button
					icon="refresh"
					onclick={() => (recalculating = true)}
					testid="statement-recalculate-button">{m.statements_recalculate()}</Button
				>
				<!-- Only a draft can be deleted; once sent, the statement stays as the tenant received it -->
				<Button
					variant="danger-ghost"
					icon="delete"
					onclick={ondelete}
					testid="statement-delete-button">{m.statements_delete()}</Button
				>
			{/if}
		</div>
	</Panel>
{/if}

<!-- #534 (Fachreview 534-1 V-2, V-6): the date and the Zahlungsfrist or «Rückerstattung bis» it sets -->
<FormDialog
	bind:open={redelivering}
	action="?/redeliver"
	title={m.statements_redeliver()}
	confirmLabel={m.statements_redeliver()}
	confirmTestid="statement-redeliver-confirm"
	success={m.statements_redelivered()}
>
	<p>{statement.refund ? m.statements_redeliver_text_refund() : m.statements_redeliver_text()}</p>
</FormDialog>

<!-- Helga 338 P-1, P-2: the confirmation names what stays and what changes; the result is said at the top -->
<FormDialog
	bind:open={recalculating}
	action="?/recalculate"
	title={m.statements_recalculate_title()}
	confirmLabel={m.statements_recalculate()}
	confirmTestid="statement-recalculate-confirm"
	success={m.statements_recalculated()}
>
	<p>{m.statements_recalculate_text({ number: statement.statementNumber })}</p>
	<SplitKeysHint
		{splitKeys}
		end={m.statements_split_keys_recalculate_end()}
		testid="statement-recalculate-split-keys"
	/>
</FormDialog>
