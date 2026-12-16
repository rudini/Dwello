/** The most rows a list page asks the backend for, and the last page it may ask for */
const MAX_PAGE_SIZE = 100;
const MAX_PAGE = 100_000;
/** A whole number from 1 to `max` in the address, `fallback` without one */
const bounded = (value: string | null, fallback: number, max: number) =>
	Math.min(Math.max(Math.trunc(Number(value)) || fallback, 1), max);

/** Page and size of a list from its address, as the backend gets them: from page 1 to 100,000, at most 100 rows */
export function listPageOf(url: URL, pageSize: number) {
	return {
		page: bounded(url.searchParams.get('page'), 1, MAX_PAGE),
		pageSize: bounded(url.searchParams.get('pageSize'), pageSize, MAX_PAGE_SIZE)
	};
}
