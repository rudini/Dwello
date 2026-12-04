import { backupSetup, confirmBackup } from '$lib/server/backup';
import type { Actions, PageServerLoad } from './$types';
import { requireAdministrator } from '$lib/server/role';

// «Sicherung einrichten» (#718): the Wiederherstellungscode until the landlord types it again
export const load: PageServerLoad = async ({ fetch, locals }) => {
	requireAdministrator(locals); // #1527
	return backupSetup(fetch);
};

export const actions: Actions = {
	default: async ({ request, fetch }) => confirmBackup(fetch, await request.formData())
};
