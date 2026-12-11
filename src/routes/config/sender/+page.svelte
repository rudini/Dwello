<script lang="ts">
	import { enhance } from '$app/forms';
	import { afterNavigate } from '$app/navigation';
	import { m } from '$lib/paraglide/messages';
	import Alert from '$lib/ui/Alert.svelte';
	import LiveRegion from '$lib/ui/LiveRegion.svelte';
	import Button from '$lib/ui/Button.svelte';
	import Checkbox from '$lib/ui/Checkbox.svelte';
	import { focusFirstError } from '$lib/ui/focus-error';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import DefaultsSection from './DefaultsSection.svelte';
	import SettingField from './SettingField.svelte';
	import { help } from '../help';
	import { splitHelp } from '$lib/ui/field';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const settings = $derived(data.settings);
	const result = $derived(form as { errors?: Record<string, string>; saved?: boolean } | null);
	// #690: before a save, what the stored IBAN lacks
	const errors = $derived(result?.errors ?? data.errors);
	// empty fields of the Firmenadresse that the IBAN's error names (#450, persona Helga P-2)
	const missing = $derived((form as { missing?: string[] } | null)?.missing ?? data.missing);
	// the Kontoinhaber's (#1166) at the error of his name
	const namedBy = (field: string) =>
		missing.includes(field)
			? field.startsWith('accountHolder')
				? 'accountHolderName-error'
				: 'iban-error'
			: undefined;
	// #1166: ticked while no Kontoinhaber of his own is stored; then as the landlord sets it
	const noHolderStored = (stored = data.settings) =>
		!(
			stored.accountHolderName ||
			stored.accountHolderAddress ||
			stored.accountHolderPostalCode ||
			stored.accountHolderCity
		);
	let holderIsSender = $state(noHolderStored());
	// #1202: what the landlord types into the Kontoinhaber, kept while ticking the checkbox unmounts the fields; from the
	// stored settings when the page opens and after a save
	const typedFrom = (stored = data.settings) => ({ ...stored });
	const holder = $state(typedFrom());
	const saved = $derived(result?.saved === true);
	// #690 (persona Helga 690 H-4): opened with fields the stored IBAN lacks, two screens down: the first gets the focus,
	// as after a refused save; after the navigation, whose focus reset and scroll to «#sender» would take it (code review
	// 690-3 C-5)
	let settingsForm = $state<HTMLFormElement>();
	afterNavigate(() => {
		// the empty field, not the Kontoinhaber's name that carries the refusal (persona Weber 690 W-7)
		if (data.missing.length) focusFirstError(settingsForm, data.missing);
	});
	let saving = $state(false);

	// #1627: a long help keeps its first sentences at the field, the rest stands behind «Mehr dazu»; the
	// Verwaltungspauschale keeps the usual rate too (Fachreview 1627-1 V-3)
	const fee = $derived(splitHelp(`${help.managementFee} ${m.settings_fee_suggestion()}`, 3));
	const paymentDays = $derived(splitHelp(m.settings_payment_days_help(), 2));
	const reminderDays = $derived(splitHelp(m.settings_reminder_days_help(), 2));
</script>

<svelte:head>
	<title>{m.settings_sender_account()} - Dwello</title>
</svelte:head>

<!-- #1456: the form of the settings, on its own page -->
<div class="flex max-w-3xl flex-col gap-8" data-testid="config-sender-page">
	<PageHeader
		title={m.settings_sender_account()}
		purpose={m.settings_sender_account_text()}
		trail={[{ href: '/config', label: m.nav_settings() }]}
	/>

	<form
		bind:this={settingsForm}
		method="POST"
		use:enhance={() => {
			saving = true;
			return async ({ update, formElement, result }) => {
				await update({ reset: false });
				// #1202 (code review 1202-1 C-2): once saved, the Kontoinhaber is what is stored
				if (result.type === 'success') Object.assign(holder, data.settings);
				saving = false;
				focusFirstError(formElement);
			};
		}}
		class="flex flex-col gap-8"
		novalidate
	>
		<Panel title={m.settings_sender()} id="sender">
			<p class="text-ink-muted">
				{m.settings_sender_text()}
			</p>
			<SettingField
				name="companyName"
				label={m.settings_company_name()}
				value={settings.companyName}
				example={m.settings_company_name_example()}
				invalidBy={namedBy('companyName')}
			/>
			<SettingField
				name="companyAddress"
				label={m.buildings_street()}
				value={settings.companyAddress}
				optional
				example={m.settings_example_street()}
			/>
			<div class="grid gap-6 sm:grid-cols-3">
				<SettingField
					name="companyPostalCode"
					label={m.buildings_postal_code()}
					value={settings.companyPostalCode}
					error={errors.companyPostalCode}
					invalidBy={namedBy('companyPostalCode')}
					example="8001"
				/>
				<div class="sm:col-span-2">
					<SettingField
						name="companyCity"
						label={m.buildings_city()}
						value={settings.companyCity}
						example={m.settings_city_example()}
						invalidBy={namedBy('companyCity')}
					/>
				</div>
			</div>
			<!-- #465: in the statement's letterhead only (Fachreview 465-1 V-3) -->
			<SettingField
				type="tel"
				name="companyPhone"
				label={m.tenants_phone()}
				value={settings.companyPhone}
				help={m.settings_phone_help()}
				example="044 123 45 67"
			/>
			<SettingField
				type="email"
				name="companyEmail"
				label={m.tenants_email()}
				value={settings.companyEmail}
				error={errors.companyEmail}
				help={m.settings_email_help()}
				example="info@example.ch"
			/>
		</Panel>

		<!-- #1166: the IBAN with its Kontoinhaber, the Absender unless the box is cleared -->
		<Panel title={m.settings_account()}>
			<SettingField
				name="iban"
				label="IBAN"
				value={settings.iban}
				error={errors.iban}
				help={m.settings_iban_help()}
				example="CH93 0076 2011 6238 5295 7"
			/>
			<Checkbox
				id="accountHolderIsSender"
				name="accountHolderIsSender"
				label={m.settings_account_holder_is_sender()}
				bind:checked={holderIsSender}
				help={m.settings_account_holder_help()}
				testid="setting-accountHolderIsSender"
			/>
			{#if !holderIsSender}
				<fieldset class="flex flex-col gap-6" id="account-holder">
					<legend class="text-lg font-semibold text-ink">{m.settings_account_holder()}</legend>
					<SettingField
						name="accountHolderName"
						label={m.settings_account_holder_name()}
						bind:value={holder.accountHolderName}
						error={errors.accountHolderName}
						invalidBy={namedBy('accountHolderName')}
						example={m.settings_account_holder_name_example()}
					/>
					<SettingField
						name="accountHolderAddress"
						label={m.buildings_street()}
						bind:value={holder.accountHolderAddress}
						optional
						example={m.settings_example_street()}
					/>
					<div class="grid gap-6 sm:grid-cols-3">
						<SettingField
							name="accountHolderPostalCode"
							label={m.buildings_postal_code()}
							bind:value={holder.accountHolderPostalCode}
							error={errors.accountHolderPostalCode}
							invalidBy={namedBy('accountHolderPostalCode')}
							example="8001"
						/>
						<div class="sm:col-span-2">
							<SettingField
								name="accountHolderCity"
								label={m.buildings_city()}
								bind:value={holder.accountHolderCity}
								invalidBy={namedBy('accountHolderCity')}
								example={m.settings_city_example()}
							/>
						</div>
					</div>
				</fieldset>
			{/if}
		</Panel>

		<Panel title={m.glossary_fee_term()}>
			<SettingField
				type="decimal"
				name="managementFeePercent"
				label={m.settings_fee_label()}
				value={settings.managementFeePercent}
				error={errors.managementFeePercent}
				help={fee[0]}
				more={fee[1]}
				example="3"
			/>
		</Panel>

		<Panel title={m.settings_deadlines()}>
			<SettingField
				type="number"
				name="paymentDeadlineDays"
				label={m.settings_payment_days_label()}
				value={settings.paymentDeadlineDays}
				error={errors.paymentDeadlineDays}
				help={paymentDays[0]}
				more={paymentDays[1]}
			/>
			<SettingField
				type="number"
				name="reminderAfterDays"
				label={m.settings_reminder_days_label()}
				value={settings.reminderAfterDays}
				error={errors.reminderAfterDays}
				help={reminderDays[0]}
				more={reminderDays[1]}
			/>
		</Panel>

		<DefaultsSection
			{settings}
			heatingProfiles={data.heatingProfiles}
			distributionKeys={data.distributionKeys}
		/>

		<!-- #690 (persona Helga 450): every refused save says that none of the fields was saved -->
		{#if result?.errors}
			<Alert tone="critical" title={m.settings_not_saved()} testid="form-error">
				{#if errors.form}<p>{errors.form}</p>{/if}
				<p>{m.settings_not_saved_text()}</p>
			</Alert>
		{/if}
		<LiveRegion shown={saved}>
			<Alert tone="positive" title={m.settings_saved()} testid="settings-saved">
				<p>{m.settings_saved_text()}</p>
			</Alert>
		</LiveRegion>
		<div>
			<Button
				type="submit"
				variant="primary"
				icon="save"
				busy={saving}
				busyLabel={m.ui_saving()}
				testid="settings-submit">{m.settings_save()}</Button
			>
		</div>
	</form>
</div>
