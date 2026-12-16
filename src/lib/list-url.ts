const withParams = (path: string, params: URLSearchParams) =>
	params.size ? `${path}?${params}` : path;

/** URL of a list page filtered by the given values (empty ones left out), starting again at the first page */
export function listSearchUrl(path: string, filters: Record<string, string>): string {
	return withParams(
		path,
		new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
	);
}

/** URL of another page of the current list, keeping its filters; the first page without «page» (#682) */
export function listPageUrl(url: URL, page: number): string {
	const params = new URLSearchParams(url.searchParams);
	if (page > 1) params.set('page', String(page));
	else params.delete('page');
	return withParams(url.pathname, params);
}

type Navigation = { type: string; from: { url: URL } | null; to: { url: URL } | null };

/**
 * The list moved on its own page: searched or filtered (a GET form, also with unchanged filters), or another page,
 * the reset link of an empty list, the browser's back and forward buttons (#681)
 */
export function isListNavigation({ type, from, to }: Navigation): boolean {
	if (!from || !to || from.url.pathname !== to.url.pathname) return false;
	return type === 'form' || from.url.search !== to.url.search;
}

/** The most rows a list page asks the backend for, and the last page it may ask for */
const MAX_PAGE_SIZE = 100;
const MAX_PAGE = 100_000;
const positive = (value: string | null) => Math.max(0, parseInt(value ?? '', 10) || 0);

/** Page and size of a list from its address, as the backend gets them: from page 1 to 100,000, at most 100 rows */
export function listPageOf(url: URL, pageSize: number) {
	return {
		page: Math.min(positive(url.searchParams.get('page')) || 1, MAX_PAGE),
		pageSize: Math.min(positive(url.searchParams.get('pageSize')) || pageSize, MAX_PAGE_SIZE)
	};
}
