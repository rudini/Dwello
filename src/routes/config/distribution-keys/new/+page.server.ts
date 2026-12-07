import { requireChanging } from '$lib/backend-error';
import { createDistributionKey, testFormula } from '$lib/server/distribution-key';
import type { Actions, PageServerLoad } from './$types';

export const actions: Actions = {
	save: ({ request, fetch }) => createDistributionKey(fetch, request),
	test: ({ request, fetch }) => testFormula(fetch, request)
};

// #1528: a page that only serves a change
export const load: PageServerLoad = ({ locals }) => requireChanging(locals);
