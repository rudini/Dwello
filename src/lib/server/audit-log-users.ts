import { m } from '$lib/paraglide/messages';
import { roleName } from '$lib/roles';

type Details = Record<string, unknown>;

// #1529: the entries of the user management, the role in the UI language (wording Fachprüfung 1529-1)
const role = (d: Details, key = 'role') => roleName(String(d[key]));
export const USER_TEXTS: Record<string, (d: Details) => string> = {
	user_added: (d) => m.audit_user_added({ email: String(d.email), role: role(d) }),
	user_added_sign_in: (d) => m.audit_user_added_sign_in({ email: String(d.email), role: role(d) }),
	user_added_setup: (d) => m.audit_user_added_setup({ email: String(d.email), role: role(d) }),
	user_role_changed: (d) =>
		m.audit_user_role_changed({ email: String(d.email), from: role(d, 'from'), to: role(d, 'to') }),
	user_deactivated: (d) => m.audit_user_deactivated({ email: String(d.email) }),
	user_reactivated: (d) => m.audit_user_reactivated({ email: String(d.email) }),
	user_removed: (d) => m.audit_user_removed({ email: String(d.email) })
};

// entries Dwello writes itself name no user; every other entry without one is older than the user it records
const WITHOUT_USER = new Set(['access_key_expired', 'mcp_call']);

/** The line «Benutzer: …» of an entry; empty where Dwello wrote it itself */
export const userLine = (action: string, user: string | null) =>
	user ? m.audit_user({ email: user }) : WITHOUT_USER.has(action) ? '' : m.audit_user_unknown();
