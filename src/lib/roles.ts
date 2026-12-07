import { m } from '$lib/paraglide/messages';

// #1527, #1528: the roles as the users page names and offers them, from the most rights to the fewest after the default
const NAMES = {
	manager: m.role_verwalter,
	administrator: m.role_administrator,
	viewer: m.role_betrachter
};
type RoleValue = keyof typeof NAMES;

export const roleName = (role: string) => (NAMES[role as RoleValue] ?? m.role_verwalter)();

export const roleOptions = () =>
	(Object.keys(NAMES) as RoleValue[]).map((value) => ({ value, label: roleName(value) }));

/** What the signed-in Administrator gives up with another role of his own, asked before (#1528, Fachreview V-3) */
export const ownRoleConsequence = (role: string | undefined) =>
	role === 'viewer' ? m.users_confirm_self_viewer() : m.users_confirm_self_role();
