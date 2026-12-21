<script lang="ts">
	import { enhance } from '$app/forms';
	import { readOnly } from '$lib/ui/read-only';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';

	// Creates the berichtigte Abrechnung; a Betrachter sees no control that changes data (#1528)
	const viewer = readOnly();
	let creating = $state(false); // a second click would create a second berichtigte Abrechnung
</script>

{#if !viewer()}
	<form
		method="POST"
		action="?/correct"
		use:enhance={() => {
			creating = true;
			return async ({ update }) => {
				await update({ navigate: false });
				creating = false;
			};
		}}
	>
		<Button
			type="submit"
			variant="primary"
			icon="statement"
			busy={creating}
			testid="statement-create-correction-button"
		>
			{m.statements_create_correction()}
		</Button>
	</form>
{/if}
