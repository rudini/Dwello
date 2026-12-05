import { requireAdministrator } from '$lib/server/users';
import type { LayoutServerLoad } from './$types';

// #1527, #1533: the settings pages of the Administrators; a Verwalter gets the refusal page (the backend refuses him
// too). Its error comes before the page's, which runs alongside
const ADMINISTRATOR_PAGES = ['users', 'sender', 'ki', 'access-keys', 'audit-log', 'backup'].map(
	(page) => `/config/${page}`
);

export const load: LayoutServerLoad = ({ locals, url }) => {
	if (
		ADMINISTRATOR_PAGES.some((page) => url.pathname === page || url.pathname.startsWith(`${page}/`))
	)
		requireAdministrator(locals);
};
