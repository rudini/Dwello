<script lang="ts" module>
	// #1626: the parts of a row, the same in every list: name with its addition, context, amount, status, action.
	// On the phone the amount stands beside the name, below them the context and the status, then the action;
	// side by side where the list is 56rem wide. The order in the page stays the reading order.
	const context = 'order-3 min-w-0 break-words @4xl:order-none @4xl:flex-none @4xl:shrink-0';
	const amount = 'order-2 text-right tabular-nums @4xl:order-none @4xl:shrink-0';
	// a record without a page of its own (a document): the same row, but no link, so it does not light up (#1646)
	const plain =
		'relative flex flex-wrap items-start gap-x-4 gap-y-2 p-4 @4xl:flex-nowrap @4xl:items-center';
	export const row = {
		plain,
		item: `${plain} hover:bg-sunken`,
		name: 'order-1 flex min-w-0 flex-1 basis-1/2 flex-col gap-1 break-words @4xl:order-none @4xl:basis-0',
		context: `${context} flex-1 basis-1/2 @4xl:w-1/4`,
		contextLine: `${context} basis-full @4xl:w-1/5`, // a line of its own, where status and action need one together
		amount: `${amount} @4xl:w-40`,
		amounts: `${amount} @4xl:w-64`, // two amounts with their labels
		status: 'order-4 flex flex-col items-start gap-1 @4xl:order-none @4xl:w-40 @4xl:shrink-0',
		// above the row link, so its buttons stay buttons of their own
		action:
			'relative order-5 ml-auto flex flex-wrap justify-end gap-2 @4xl:order-none @4xl:ml-0 @4xl:shrink-0'
	};
</script>

<script lang="ts">
	import type { ReadonlyURL } from '$app/state';
	import type { Snippet } from 'svelte';
	import Pagination from './Pagination.svelte';

	type Count = (inputs: { count: number }) => string;
	type PageCount = (inputs: {
		from: number;
		to: number;
		total: number;
		page: number;
		pages: number;
	}) => string;

	// The records of a list page: a heading that counts them and takes the focus after a search, the list, its pages
	let {
		id,
		counts,
		shown,
		listClass = 'flex flex-col divide-y divide-line rounded-panel border border-line bg-surface',
		url,
		page,
		pageSize,
		total,
		children
	}: {
		id: string; // of the heading, which names the section
		// the heading's texts for one and several records, and for one and several shown of a longer list
		counts: { one: Count; many: Count; pageOne: PageCount; pageMany: PageCount };
		shown: number; // records on this page
		listClass?: string;
		url: ReadonlyURL;
		page: number;
		pageSize: number;
		total: number;
		children: Snippet; // the list's items
	} = $props();

	// #670, #682: over several pages the heading names the records shown and the page, not only the total
	const heading = $derived.by(() => {
		const pages = Math.ceil(total / pageSize);
		if (pages < 2) return (total === 1 ? counts.one : counts.many)({ count: total });
		const from = (page - 1) * pageSize + 1;
		return (shown === 1 ? counts.pageOne : counts.pageMany)({
			from,
			to: from + shown - 1,
			total,
			page,
			pages
		});
	});
</script>

<section aria-labelledby={id} class="flex flex-col gap-4 @container">
	<h2 {id} tabindex="-1" data-results data-testid="list-results" class="text-xl font-bold text-ink">{heading}</h2>
	<ul class={listClass}>
		{@render children()}
	</ul>
</section>
<Pagination {url} {page} {pageSize} {total} />
