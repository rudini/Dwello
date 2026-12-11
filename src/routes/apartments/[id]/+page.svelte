<script lang="ts">
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import CurrentTenantCard from './CurrentTenantCard.svelte';
	import MonthlyCostsCard from './MonthlyCostsCard.svelte';
	import Button from '$lib/ui/Button.svelte';
	import DetailColumns from '$lib/ui/DetailColumns.svelte';
	import PageHeader from '$lib/ui/PageHeader.svelte';
	import Panel from '$lib/ui/Panel.svelte';
	import { formatDate } from '$lib/utils/format';
	import ApartmentFacts from './ApartmentFacts.svelte';
	import ContractHistory from './ContractHistory.svelte';
	import DeleteApartmentDialog from './DeleteApartmentDialog.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let deleting = $state(false);

	const apartment = $derived(data.apartment);
	const building = $derived(apartment.building);
	const next = $derived(data.nextContract);
	const title = $derived(m.buildings_apartment_number({ number: apartment.number }));

	const viewer = readOnly(); // #1528: a Betrachter sees no control that changes data
</script>

<svelte:head>
	<title>{title}, {building.name} - Dwello</title>
</svelte:head>

<div class="flex flex-col gap-8">
	<PageHeader
		{title}
		purpose="{building.address}, {building.postalCode} {building.city}"
		trail={[
			{ href: '/apartments', label: m.nav_apartments() },
			{ href: `/buildings/${building.id}`, label: building.name }
		]}
	>
		{#snippet action()}
			{#if !viewer()}
				<Button
					href="/apartments/{apartment.id}/edit"
					icon="edit"
					ariaLabel={m.common_action_of_aria({ action: m.buildings_edit(), record: title })}
					testid="apartment-edit-button">{m.buildings_edit()}</Button
				>
				<!-- an apartment that no longer exists cannot be let (#1311) -->
				{#if !data.currentContract && apartment.status !== 'discontinued'}
					<!-- a relet apartment is rented from a date on: another contract is no longer the next step -->
					<Button
						href="/contracts/new?apartment={apartment.id}"
						variant={next ? 'secondary' : 'primary'}
						icon="contract"
						ariaLabel={m.common_action_of_aria({ action: m.dashboard_add_contract(), record: title })}
						testid="apartment-new-contract">{m.dashboard_add_contract()}</Button
					>
				{/if}
				<Button
					variant="danger-ghost"
					icon="delete"
					onclick={() => (deleting = true)}
					ariaLabel={m.common_action_of_aria({ action: m.buildings_delete(), record: title })}
					testid="apartment-delete-button">{m.buildings_delete()}</Button
				>
			{/if}
		{/snippet}
	</PageHeader>

	<DetailColumns>
		{#snippet side()}
			<ApartmentFacts {apartment} sizeChangeError={form?.sizeChangeError} />
			{#if data.currentContract}
				<CurrentTenantCard contract={data.currentContract} />
				<MonthlyCostsCard costs={data.monthlyCosts} />
			{:else if next}
				<Panel title={m.apartments_next_tenant()}>
					<p class="text-ink" data-testid="apartment-next-tenant">
						{m.apartments_let_from_to({ date: formatDate(next.startDate) })}
						<a
							href="/tenants/{next.tenantId}"
							class="font-semibold text-accent underline underline-offset-4 hover:text-accent-strong"
							>{next.tenantName}</a
						>.
					</p>
					<p class="text-ink-muted">{m.apartments_no_contract_until()}</p>
				</Panel>
			{:else}
				<Panel title={m.apartments_current_tenant()}>
					<p class="text-ink-muted" data-testid="apartment-vacant">
						{m.apartments_not_let()}
					</p>
				</Panel>
			{/if}
		{/snippet}
		{#snippet main()}
			<ContractHistory contracts={data.contractHistory} />
		{/snippet}
	</DetailColumns>
</div>

<DeleteApartmentDialog
	bind:open={deleting}
	number={apartment.number}
	buildingId={building.id}
	hasContracts={data.contractHistory.length > 0}
	serverError={form?.deleteError}
	refused={form?.deleteImpossible}
/>
