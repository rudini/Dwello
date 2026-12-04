<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { flushSync } from 'svelte';
	import { FRANCS } from '$lib/contract-form';
	import { exceededDepositLimit } from './deposit-limit';
	import type { Json } from '$lib/types';
	import type { Deposit } from '../../../backend/src/api/contract';
	import { addToast } from '$lib/stores';
	import { formatCurrency, formatDate, plainAmount } from '$lib/utils/format';
	import { focusFirstError } from '$lib/ui/focus-error';
	import ActionDialog from '$lib/ui/ActionDialog.svelte';
	import Alert from '$lib/ui/Alert.svelte';
	import Button from '$lib/ui/Button.svelte';
	import DateInput from '$lib/ui/DateInput.svelte';
	import MoneyInput from '$lib/ui/MoneyInput.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import RadioGroup from '$lib/ui/RadioGroup.svelte';
	import TextInput from '$lib/ui/TextInput.svelte';

	// #1518: the Mietzinsdepot of the contract and its Stand; above three Monatszinse a warning, saved anyway
	let {
		deposit,
		monthlyTotal,
		name,
		error,
		removeError
	}: {
		deposit: Json<Deposit> | null;
		monthlyTotal: number; // «Monatlich total» of today (Fachreview 1518-1)
		name: string;
		error?: string;
		removeError?: string;
	} = $props();

	const statuses = [
		{
			value: 'held',
			label: m.contracts_deposit_held(),
			description: m.contracts_deposit_held_help()
		},
		{
			value: 'release_requested',
			label: m.contracts_deposit_release_requested(),
			description: m.contracts_deposit_release_requested_help()
		},
		{
			value: 'released',
			label: m.contracts_deposit_released(),
			description: m.contracts_deposit_released_help()
		}
	];
	// the Stand as the panel shows it, with its day
	const shownStatus = (d: Json<Deposit>) =>
		d.status === 'released'
			? m.contracts_deposit_shown_released({ date: formatDate(d.statusOn ?? '') })
			: d.status === 'release_requested'
				? m.contracts_deposit_shown_requested({ date: formatDate(d.statusOn ?? '') })
				: d.paidOn
					? m.contracts_deposit_shown_held_since({ date: formatDate(d.paidOn) })
					: m.contracts_deposit_shown_held();
	const warning = (limit: number) => m.contracts_deposit_warning({ limit: formatCurrency(limit) });

	let editing = $state(false);
	let removing = $state(false);
	let amount = $state('');
	let bank = $state('');
	let account = $state('');
	let paidOn = $state('');
	let status = $state('held');
	// the day of each Stand on its own: another Stand does not take the stored one's day (personas Marco P-2, Dr. Weber P-5)
	let days = $state({ release_requested: '', released: '' });
	const statusOn = $derived(status === 'held' ? '' : days[status as keyof typeof days]);
	let amountError = $state('');
	let statusOnError = $state('');

	const savedLimit = $derived(
		deposit && exceededDepositLimit(Number(deposit.amount), monthlyTotal)
	);
	const typedLimit = $derived(exceededDepositLimit(Number(plainAmount(amount)), monthlyTotal));

	function edit() {
		amount = deposit?.amount ?? '';
		bank = deposit?.bank ?? '';
		account = deposit?.account ?? '';
		paidOn = deposit?.paidOn ?? '';
		status = deposit?.status ?? 'held';
		days = {
			release_requested: '',
			released: '',
			...(deposit?.statusOn && { [deposit.status]: deposit.statusOn })
		};
		amountError = statusOnError = '';
		editing = true;
	}

	// checked before sending: what is missing is said at its field, which gets the focus
	function check() {
		amountError = statusOnError = '';
		flushSync();
		const typed = plainAmount(amount);
		if (!FRANCS.test(typed) || Number(typed) <= 0) amountError = m.contracts_deposit_error_amount();
		if (status !== 'held' && !statusOn)
			statusOnError =
				status === 'released'
					? m.contracts_deposit_error_released_on()
					: m.contracts_deposit_error_requested_on();
		// a date field's own error (a day that does not exist) holds the dialog too (persona Dr. Weber P-1)
		const dialog = document.querySelector('[role="dialog"]');
		const ok = !amountError && !statusOnError && !dialog?.querySelector('[aria-invalid="true"]');
		if (!ok) focusFirstError(dialog);
		return ok;
	}
</script>

<Panel title={m.contracts_deposit_title()}>
	{#if deposit}
		<dl class="flex flex-col gap-4 tabular-nums">
			<div>
				<dt class="text-ink-muted">{m.contracts_deposit_amount()}</dt>
				<dd class="font-semibold text-ink" data-testid="contract-deposit-amount">
					{formatCurrency(Number(deposit.amount))}
				</dd>
			</div>
			{#if deposit.bank}
				<div>
					<dt class="text-ink-muted">{m.contracts_deposit_bank()}</dt>
					<dd class="font-semibold text-ink" data-testid="contract-deposit-bank">{deposit.bank}</dd>
				</div>
			{/if}
			{#if deposit.account}
				<div>
					<dt class="text-ink-muted">{m.contracts_deposit_account()}</dt>
					<dd class="font-semibold text-ink" data-testid="contract-deposit-account">
						{deposit.account}
					</dd>
				</div>
			{/if}
			{#if deposit.paidOn}
				<div>
					<dt class="text-ink-muted">{m.contracts_deposit_paid_on()}</dt>
					<dd class="font-semibold text-ink" data-testid="contract-deposit-paid-on">
						{formatDate(deposit.paidOn)}
					</dd>
				</div>
			{/if}
			<div>
				<dt class="text-ink-muted">{m.contracts_deposit_status()}</dt>
				<dd class="font-semibold text-ink" data-testid="contract-deposit-state">
					{shownStatus(deposit)}
				</dd>
			</div>
		</dl>
		{#if savedLimit}
			<Alert tone="caution" title={warning(savedLimit)} testid="contract-deposit-warning" />
		{/if}
		<div class="flex flex-wrap gap-4">
			<Button onclick={edit} icon="edit" testid="contract-deposit-button">
				{m.contracts_deposit_edit()}
			</Button>
			<Button
				variant="danger-ghost"
				onclick={() => (removing = true)}
				icon="delete"
				testid="contract-deposit-remove"
			>
				{m.contracts_deposit_remove()}
			</Button>
		</div>
	{:else}
		<p class="text-ink-muted" data-testid="contract-deposit-empty">{m.contracts_deposit_empty()}</p>
		<div>
			<Button onclick={edit} icon="add" testid="contract-deposit-button">
				{m.contracts_deposit_add()}
			</Button>
		</div>
	{/if}
</Panel>

<ActionDialog
	bind:open={editing}
	action="?/deposit"
	title={m.contracts_deposit_title()}
	confirmLabel={m.contracts_deposit_save()}
	confirmTestid="contract-deposit-confirm"
	{error}
	fields={{ amount, bank, account, paidOn, status, statusOn }}
	{check}
	onsuccess={() => addToast('success', m.contracts_deposit_saved({ name }))}
>
	<MoneyInput
		id="depositAmount"
		label={m.contracts_deposit_amount()}
		help={m.contracts_deposit_amount_help()}
		error={amountError}
		note={typedLimit
			? {
					text: `${warning(typedLimit)} ${m.contracts_deposit_warning_save()}`,
					testid: 'contract-deposit-dialog-warning'
				}
			: undefined}
		bind:value={amount}
		testid="contract-deposit-amount-input"
	/>
	<TextInput
		id="depositBank"
		label={m.contracts_deposit_bank()}
		help={m.contracts_deposit_bank_help()}
		optional
		bind:value={bank}
		testid="contract-deposit-bank-input"
	/>
	<TextInput
		id="depositAccount"
		label={m.contracts_deposit_account()}
		help={m.contracts_deposit_account_help()}
		optional
		bind:value={account}
		testid="contract-deposit-account-input"
	/>
	<DateInput
		id="depositPaidOn"
		label={m.contracts_deposit_paid_on()}
		help={m.contracts_deposit_paid_on_help()}
		optional
		bind:value={paidOn}
		testid="contract-deposit-paid-on-input"
	/>
	<RadioGroup
		name="depositStatus"
		legend={m.contracts_deposit_status()}
		options={statuses}
		bind:value={status}
		testid="contract-deposit-status"
	/>
	{#if status !== 'held'}
		<DateInput
			id="depositStatusOn"
			label={status === 'released'
				? m.contracts_deposit_released_on()
				: m.contracts_deposit_requested_on()}
			error={statusOnError}
			bind:value={days[status as keyof typeof days]}
			testid="contract-deposit-status-on-input"
		/>
	{/if}
</ActionDialog>

<ActionDialog
	bind:open={removing}
	action="?/removeDeposit"
	title={m.contracts_deposit_remove()}
	confirmLabel={m.contracts_deposit_remove()}
	danger
	confirmTestid="contract-deposit-remove-confirm"
	error={removeError}
	onsuccess={() => addToast('success', m.contracts_deposit_removed({ name }))}
>
	<p>{m.contracts_deposit_remove_confirm({ name })}</p>
</ActionDialog>
