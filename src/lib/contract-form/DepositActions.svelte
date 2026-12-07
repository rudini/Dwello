<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { readOnly } from '$lib/ui/read-only';
	import Button from '$lib/ui/Button.svelte';

	// #1518: add, change or remove the Mietzinsdepot; a Betrachter sees no control that changes data (#1528)
	let { added, onedit, onremove }: { added: boolean; onedit: () => void; onremove: () => void } =
		$props();

	const viewer = readOnly();
</script>

{#if !viewer()}
	<div class="flex flex-wrap gap-4">
		{#if added}
			<Button onclick={onedit} icon="edit" testid="contract-deposit-button">
				{m.contracts_deposit_edit()}
			</Button>
			<Button
				variant="danger-ghost"
				onclick={onremove}
				icon="delete"
				testid="contract-deposit-remove"
			>
				{m.contracts_deposit_remove()}
			</Button>
		{:else}
			<Button onclick={onedit} icon="add" testid="contract-deposit-button">
				{m.contracts_deposit_add()}
			</Button>
		{/if}
	</div>
{/if}
