import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import type { Role } from '../../../backend/src/api/user';

// #1527: the roles of a user; what a Verwalter may not do, the backend refuses as well
export type { Role };

const BACKEND = process.env.BACKEND_URL || 'http://localhost:3001';

/** The signed-in person's role, asked of the backend on every page; `ended`: the backend no longer takes the session
 * (`deactivated`: by an Administrator). A backend that does not answer gives the fewest rights, and the page says it */
export async function sessionRole(
	fetch: typeof globalThis.fetch
): Promise<{ role: Role } | { ended: true; deactivated: boolean }> {
	let response: Response | null;
	try {
		response = await fetch(`${BACKEND}/api/v1/users/me`);
	} catch {
		response = null;
	}
	if (response?.status === 401)
		return {
			ended: true,
			deactivated: ((await response.json()) as { code?: string }).code === 'USER_DEACTIVATED'
		};
	return { role: response?.ok ? ((await response.json()) as { role: Role }).role : 'verwalter' };
}

/** The pages of the Administrator: user management and the settings decided for the role (#1527) */
export function requireAdministrator(locals: App.Locals) {
	if (locals.user?.role !== 'administrator') error(403, m.admin_only_page());
}
