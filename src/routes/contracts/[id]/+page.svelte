<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import { flushSync, tick, untrack } from 'svelte';
	import {
		contractEnd,
		contractEndError,
		pastEndConfirmation,
		shortNoticePeriod,
		type RefusedStatement
	} from '$lib/contract-status';
	import { enhance } from '$app/forms';
	import { dialogSubmit } from '$lib/ui/dialog-submit';
	import PastEndConfirm from '../PastEndConfirm.svelte';
	import RefusedStatements from '../RefusedStatements.svelte';
	import { formatDate } from '$lib/utils/format';
	import { managementFeeText } from '$lib/contract-form';
	import DateInput from '$lib/ui/DateInput.svelte';
	import { focusFirstError } from '$lib/ui/focus-error';
	import { addToast } from '$lib/stores';
	import Button from '$lib/ui/Button.svelte';
	import DetailColumns from '$lib/ui/DetailColumns.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import ActionDialog from '$lib/ui/ActionDialog.svelte';
	import RadioGroup from '$lib/ui/RadioGroup.svelte';
	import ContractParties from './ContractParties.svelte';
	import DeleteContract from './DeleteContract.svelte';
	import FixedTermCheck from './FixedTermCheck.svelte';
	import ContractTerms from './ContractTerms.svelte';
	import ContractDeposit from '$lib/contract-form/ContractDeposit.svelte';
	import RentBasis from '$lib/contract-form/RentBasis.svelte';
	import MissingStatement from './MissingStatement.svelte';
	import MoveOut from './MoveOut.svelte';
	import NextSteps from './NextSteps.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const contract = $derived(data.contract);
	const name = $derived(`${contract.tenant.firstName} ${contract.tenant.lastName}`);
	const title = $derived(m.apartments_contract_of({ name }));
	const status = $derived(contract.status);
	let ending = $state(false);
	// the last day of the tenancy, the Kündigungstermin; typed on purpose, no day proposed (a quick confirm must not
	// end the contract today); a past day, e.g. a notice recorded late, is confirmed with its consequence
	let endDate = $state('');
	let endError = $state('');
	// the day the notice arrived (A-3): optional, no day proposed; a Kündigungsfrist under 3 months is pointed out,
	// never refused (a Ersatzmieter or an agreed end are allowed)
	let noticeReceivedOn = $state('');
	// #1148: a notice or an Aufhebungsvereinbarung; an agreement has no notice that arrived and no Kündigungsfrist;
	// nothing preselected, the landlord chooses (#1277)
	let endKind = $state('');
	let endKindError = $state('');
	const byAgreement = $derived(endKind === 'agreement');
	const endKinds = [
		{
			value: 'notice',
			label: m.contracts_end_kind_notice(),
			description: m.contracts_end_kind_notice_help()
		},
		{
			value: 'agreement',
			label: m.contracts_end_kind_agreement(),
			description: m.contracts_end_kind_agreement_help()
		}
	];
	const noticeNote = $derived(
		shortNoticePeriod(noticeReceivedOn, endDate)
			? { text: m.contracts_notice_period_short(), testid: 'contract-notice-period-hint' }
			: undefined
	);
	let confirmedDay = $state('');
	const pastConfirmed = $derived(confirmedDay !== '' && confirmedDay === endDate);
	let pastError = $state('');
	const pastEnd = $derived(pastEndConfirmation(endDate, data.today) !== null);
	function startEnding() {
		endDate = '';
		noticeReceivedOn = '';
		endKind = '';
		endKindError = '';
		endError = '';
		confirmedDay = '';
		pastError = '';
		ending = true;
	}
	// an error at the field names a day: another day typed takes it back
	let endErrorFor = '';
	$effect(() => {
		if (endDate === endErrorFor) return;
		endErrorFor = endDate;
		endError = '';
	});
	// checked in the dialog before sending: a wrong date is said at the field, which gets the focus
	function checkEndDate() {
		endError = pastError = endKindError = '';
		flushSync(); // cleared first: the same error set again shows again
		endError = contractEndError(endDate, contract.startDate, data.today) ?? '';
		if (!endError && !pastConfirmed) pastError = pastEndConfirmation(endDate, data.today) ?? '';
		if (!endKind) endKindError = m.contracts_end_kind_required();
		if (endError || pastError || endKindError) focusFirstError(document.querySelector('[role="dialog"]'));
		return !endError && !pastError && !endKindError;
	}
	// the toast names the day the tenancy ends, or since when it has ended
	// the statements that refused the end, to open or to delete one (A-10)
	// only for the day refused: another day typed afterwards may not need the draft deleted (review K-2)
	const refused = $derived(
		form && 'refusedDay' in form && 'refused' in form && form.refusedDay === endDate
			? (form.refused as RefusedStatement[])
			: null
	);
	// a refusal of another day points to an offer no longer shown (Haiku review of the K2 fixes)
	const refusal = $derived(
		form && 'refusedDay' in form && form.refusedDay !== endDate ? undefined : form?.endError
	);
	let deletingDraft = $state(false);
	// the wizard opens next: the message says what happened before (personas K1)
	const draftDeletedMessage = (number: string) =>
		m.contracts_draft_deleted_toast({ name, number, date: formatDate(endDate) });

	function endedMessage() {
		if (pastEnd) return m.contracts_ended_toast({ name, date: formatDate(endDate) });
		// the notice runs: the page now shows what to do next, above (personas K1); whether it ends today, the reloaded
		// contract says (#815)
		const ends = data.endsToday
			? m.contracts_ends_today_toast({ name })
			: m.contracts_ends_on_toast({ name, date: formatDate(endDate) });
		// only when the reloaded page shows them (Haiku review N1)
		return data.nextSteps ? `${ends}. ${m.contracts_next_steps_hint()}` : ends;
	}
	// a refusal of the draft delete is read like one of the end itself
	async function focusRefusal(result: { type: string }) {
		if (result.type !== 'failure') return;
		await tick();
		document.querySelector<HTMLElement>('[role="dialog"] [data-testid="form-error"]')?.focus();
	}
	// a refused delete (also without JavaScript) shows the dialog with its reason
	let deleting = $state(untrack(() => !!form?.deleteError));

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<svelte:head>
	<title>{m.contracts_title()} - {name} - Dwello</title>
</svelte:head>

<div class="flex flex-col gap-8">
	<PageHeader
		{title}
		purpose="{m.buildings_apartment_number({ number: contract.apartment.number })} · {contract
			.building.name || contract.building.address}"
		trail={[{ href: '/contracts', label: m.nav_contracts() }]}
	>
		{#snippet action()}
			{#if !viewer()}
				<Button
					href="/contracts/{contract.id}/edit"
					icon="edit"
					ariaLabel={m.common_action_of_aria({ action: m.buildings_edit(), record: title })}
					testid="contract-edit-button">{m.buildings_edit()}</Button
				>
				{#if !contract.endDate}
					<Button
						onclick={startEnding}
						icon="calendar-busy"
						ariaLabel={m.common_action_of_aria({ action: m.contracts_end_action(), record: title })}
						testid="contract-end-button"
						>{m.contracts_end_action()}</Button
					>
				{/if}
				<Button
					variant="danger-ghost"
					onclick={() => (deleting = true)}
					icon="delete"
					ariaLabel={m.common_action_of_aria({ action: m.buildings_delete(), record: title })}
					testid="contract-delete-button">{m.buildings_delete()}</Button
				>
			{/if}
		{/snippet}
	</PageHeader>

	<!-- first what a notice asks for next, then a missing statement: personas K1 read the yellow hint as the notice's -->
	<NextSteps
		shown={data.nextSteps}
		apartmentId={contract.apartmentId}
		tenantId={contract.tenantId}
		contractId={contract.id}
		{name}
		byAgreement={contract.byAgreement}
	/>
	<FixedTermCheck shown={!viewer() && data.fixedTermCheck} endDate={contract.endDate} {name} {form} />
	<MoveOut moveOut={data.moveOut} />
	<MissingStatement missing={data.missingStatements} />

	<DetailColumns>
		{#snippet side()}
			<ContractParties
				tenant={contract.tenant}
				apartment={contract.apartment}
				building={contract.building}
			/>
			<Panel title={m.contracts_related()}>
				<div class="flex flex-col gap-4 hyphens-auto">
					<Button
						href="/statements?contract={contract.id}"
						icon="statement"
						testid="contract-statements-link">{m.nav_statements()}</Button
					>
					<Button
						href="/invoices?building={contract.building.id}"
						icon="invoice"
						testid="contract-invoices-link">{m.contracts_building_invoices()}</Button
					>
				</div>
			</Panel>
		{/snippet}
		{#snippet main()}
			<ContractTerms
				startDate={contract.startDate}
				endDate={contract.endDate}
				end={contractEnd(contract.endDate, contract.terminated, contract.byAgreement)}
				noticeReceivedOn={contract.noticeReceivedOn}
				billedUntil={contract.billedUntil}
				{status}
				rent={data.rentBreakdown}
				fee={managementFeeText(contract.managementFeeAgreed, contract.managementFeePercent)}
				agreedCosts={data.agreedCosts}
				advancePayments={contract.advancePayments}
				advanceDelete={form?.advanceDeleteError
					? { validFrom: String(form.validFrom), error: form.advanceDeleteError }
					: null}
			/>
			<ContractDeposit
				deposit={data.deposit}
				monthlyTotal={data.rentBreakdown.total}
				{name}
				error={form?.depositError}
				removeError={form?.depositRemoveError}
			/>
			<RentBasis shown={data.rentBasis} />
			{#if !viewer()}
				<!-- the Übergabeprotokoll of the Einzug, and of the Auszug once there is a Vertragsende (#1521) -->
				<Panel title={m.handover_panel_title()} testid="contract-handover">
					<div class="flex flex-col gap-4">
						<p class="text-ink">{m.handover_panel_help()}</p>
						<div class="flex flex-wrap gap-4">
							<Button
								href="/handover/{contract.id}/move-in"
								icon="edit"
								testid="contract-handover-move-in">{m.handover_move_in_button()}</Button
							>
							{#if contract.endDate}
								<Button
									href="/handover/{contract.id}/move-out"
									icon="edit"
									testid="contract-handover-move-out">{m.handover_move_out_button()}</Button
								>
							{/if}
						</div>
						{#if !contract.endDate}
							<p class="text-ink-muted" data-testid="contract-handover-move-out-unavailable">
								{m.handover_move_out_unavailable()}
							</p>
						{/if}
					</div>
				</Panel>
			{/if}
		{/snippet}
	</DetailColumns>
</div>

<ActionDialog
	bind:open={ending}
	action="?/end"
	title={m.contracts_end_title({ name, apartment: contract.apartment.number })}
	confirmLabel={m.contracts_end_confirm()}
	confirmTestid="contract-end-confirm"
	error={refusal}
	fields={{
		endDate,
		noticeReceivedOn,
		byAgreement: byAgreement ? 'on' : '',
		pastConfirmed: pastConfirmed ? 'on' : ''
	}}
	check={checkEndDate}
	onsuccess={() => addToast('success', endedMessage())}
>
	{#snippet afterError()}
		<RefusedStatements statements={refused ?? []} tenant={name}>
			{#snippet action(draft, consequence)}
				<form
					method="POST"
					action="?/endDeletingDraft"
					use:enhance={dialogSubmit(
						() => ({}),
						(busy) => (deletingDraft = busy),
						focusRefusal,
						() => addToast('success', draftDeletedMessage(draft.statementNumber))
					)}
				>
					<input type="hidden" name="endDate" value={endDate} />
					<input type="hidden" name="noticeReceivedOn" value={noticeReceivedOn} />
					<input type="hidden" name="byAgreement" value={byAgreement ? 'on' : ''} />
					<input type="hidden" name="pastConfirmed" value={pastConfirmed ? 'on' : ''} />
					<input type="hidden" name="statementId" value={draft.id} />
					<Button
						type="submit"
						variant="danger"
						icon="delete"
						busy={deletingDraft}
						describedby={consequence}
						testid="delete-draft-and-end">{m.contracts_delete_draft_and_end()}</Button
					>
				</form>
			{/snippet}
		</RefusedStatements>
	{/snippet}
	<DateInput
		id="endDate"
		label={m.dashboard_kind_contract_end()}
		help={m.contracts_end_date_help()}
		min={contract.startDate.slice(0, 10)}
		error={endError}
		bind:value={endDate}
		testid="contract-end-date-input"
	/>
	<PastEndConfirm
		{endDate}
		startDate={contract.startDate}
		today={data.today}
		bind:confirmedDay
		bind:error={pastError}
	/>
	<RadioGroup
		name="endKind"
		legend={m.contracts_end_kind_legend()}
		options={endKinds}
		bind:value={endKind}
		error={endKindError}
		testid="contract-end-kind"
	/>
	{#if byAgreement}
		<p class="text-ink-muted" data-testid="contract-end-agreement-hint">
			{m.contracts_end_agreement_hint()}
		</p>
	{:else if endKind === 'notice'}
		<DateInput
			id="noticeReceivedOn"
			label={m.contracts_notice_received()}
			help={m.contracts_notice_received_help()}
			optional
			note={noticeNote}
			bind:value={noticeReceivedOn}
			testid="contract-notice-received-input"
		/>
		<p class="text-ink-muted">{m.contracts_end_notice_hint()}</p>
	{/if}
	<!-- the contract passes to the heirs (#155): ending it would count the time after as Leerstand -->
	<p class="text-ink-muted" data-testid="contract-end-death">{m.contracts_end_death()}</p>
</ActionDialog>

<DeleteContract
	bind:open={deleting}
	{name}
	startDate={contract.startDate}
	endDate={contract.endDate}
	future={status === 'future'}
	ended={status === 'ended'}
	billedBy={data.billedBy}
	missingStatements={data.missingStatements.length > 0}
	error={form?.deleteError}
/>
