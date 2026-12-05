import { addUser, changeUser, loadUsers, newInvitation, removeUser } from '$lib/server/users';
import type { Actions, PageServerLoad } from './$types';

// #1527: who may use Dwello and with which role; only for Administrators (../+layout.server.ts, and the backend)
export const load: PageServerLoad = async ({ fetch, locals }) =>
	loadUsers(fetch, locals.user!.email.toLowerCase());

export const actions: Actions = {
	add: async ({ request, fetch, url }) => addUser(fetch, await request.formData(), url.origin),
	change: async ({ request, fetch }) => changeUser(fetch, await request.formData()),
	link: async ({ request, fetch, url }) =>
		newInvitation(fetch, await request.formData(), url.origin),
	remove: async ({ request, fetch }) => removeUser(fetch, await request.formData())
};
