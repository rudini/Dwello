<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/ui/Button.svelte';

	// «Bearbeiten» and «Löschen» of a record's page header, each named with the record for a screen reader; not shown
	// to a Betrachter (#1528)
	let {
		editHref,
		record,
		ondelete,
		testid
	}: { editHref: string; record: string; ondelete: () => void; testid: string } = $props();
</script>

<Button
	changes
	href={editHref}
	icon="edit"
	ariaLabel={m.common_action_of_aria({ action: m.buildings_edit(), record })}
	testid="{testid}-edit-button"
>
	{m.buildings_edit()}
</Button>
<Button
	changes
	variant="danger-ghost"
	icon="delete"
	onclick={ondelete}
	ariaLabel={m.common_action_of_aria({ action: m.buildings_delete(), record })}
	testid="{testid}-delete-button"
>
	{m.buildings_delete()}
</Button>
