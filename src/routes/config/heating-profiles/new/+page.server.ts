import { requireChanging } from '$lib/backend-error';
import { saveHeatingProfile } from '$lib/server/heating-profile';
import type { Actions, PageServerLoad } from './$types';

export const actions: Actions = {
	default: ({ request, fetch }) => saveHeatingProfile(fetch, request)
};

// #1528: a page that only serves a change
export const load: PageServerLoad = ({ locals }) => requireChanging(locals);
