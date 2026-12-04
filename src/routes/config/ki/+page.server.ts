import {
	checkKiConnection,
	downloadKiModel,
	loadKiSettings,
	saveKiSettings
} from '$lib/server/ki-settings';
import type { Actions, PageServerLoad } from './$types';
import { requireAdministrator } from '$lib/server/role';

export const load: PageServerLoad = ({ fetch, locals }) => {
	requireAdministrator(locals); // #1527
	return loadKiSettings(fetch);
};

export const actions: Actions = {
	save: ({ request, fetch }) => saveKiSettings(fetch, request),
	check: ({ request, fetch }) => checkKiConnection(fetch, request),
	download: ({ fetch }) => downloadKiModel(fetch)
};
