import { acceptInvitation, invitationPage } from '$lib/server/password-login';
import type { Actions, PageServerLoad } from './$types';

// #1527: the page of an Einladungslink, reachable without a session (hooks.server.ts)
export const load: PageServerLoad = ({ fetch, url }) => invitationPage(fetch, url);

export const actions: Actions = {
	default: async ({ fetch, cookies, url, request }) =>
		acceptInvitation(fetch, cookies, url, await request.formData())
};
