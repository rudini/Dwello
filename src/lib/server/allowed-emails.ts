// Who may sign in (#51): only Google accounts whose address Google reports as verified (#1686: the user row is bound to
// the address; a session carries no flag: it was checked when it was issued), and of those the comma-separated
// ALLOWED_EMAILS, compared ignoring spaces and case. Unset (development) or «*» (the public demo) allows every such
// account. A Konto mit Passwort is always allowed: it exists only because the Betreiber created it (#576)
export function isAllowed({
	email,
	provider,
	emailVerified = true
}: {
	email: string;
	provider: string;
	emailVerified?: boolean;
}) {
	if (provider === 'local') return true;
	if (provider !== 'google' || !emailVerified) return false;
	const normal = (address: string) => address.trim().toLowerCase();
	const list = normal(process.env.ALLOWED_EMAILS ?? '');
	return !list || list === '*' || list.split(',').map(normal).includes(normal(email));
}
