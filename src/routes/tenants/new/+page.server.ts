import { requireChanging } from '$lib/backend-error';
import { saveTenant } from '$lib/server/tenant-form';
import type { Actions, PageServerLoad } from './$types';

export const actions: Actions = {
	default: ({ request, fetch }) => saveTenant(fetch, request)
};

// #1528: a page that only serves a change
export const load: PageServerLoad = ({ locals }) => requireChanging(locals);
