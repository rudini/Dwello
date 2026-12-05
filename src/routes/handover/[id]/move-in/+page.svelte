<script lang="ts">
	import HandoverForm from '../../HandoverForm.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<HandoverForm {data} {form} />
