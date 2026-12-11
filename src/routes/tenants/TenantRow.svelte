<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { TenantListItem } from '$lib/types';
	import Badge from '$lib/ui/Badge.svelte';
	import { row } from '$lib/ui/ResultList.svelte';
	import { formatDate } from '$lib/utils/format';

	// One tenant in the list: the name opens it, the whole row is its link
	let { tenant }: { tenant: TenantListItem } = $props();
</script>

<li class={row.item} data-testid="tenant-card-{tenant.id}">
	<div class={row.name}>
		<a
			href="/tenants/{tenant.id}"
			class="font-semibold text-accent underline underline-offset-4 after:absolute after:inset-0"
			>{tenant.firstName} {tenant.lastName}</a
		>
		<!-- #1626: e-mail and phone on a line each; a phone number does not break -->
		{#if tenant.email}<span class="text-ink-muted">{tenant.email}</span>{/if}
		{#if tenant.phone}<span class="whitespace-nowrap text-ink-muted">{tenant.phone}</span>{/if}
	</div>
	<span class={row.context}>
		{tenant.currentApartment && tenant.currentBuilding
			? `${tenant.currentApartment} · ${tenant.currentBuilding}`
			: tenant.nextContractStart
				? m.tenants_contract_from({ date: formatDate(tenant.nextContractStart) })
				: m.tenants_no_rent()}
	</span>
	<!-- without a status the column stays, so the context stands where it does in the other rows -->
	<span class={row.status}>
		{#if tenant.isActive}
			<Badge tone="positive" label={m.tenants_active()} testid="tenant-status" />
		{:else if tenant.isFuture}
			<Badge tone="info" label={m.tenants_future()} testid="tenant-status" />
		{/if}
	</span>
</li>
