/**
 * Sessions that must not outlive what ended them: a deactivation (also after the user is active again), and a new
 * password of a Konto mit Passwort, also for a sign-in that checked the old password while the new one was set
 */

import { afterAll, describe, expect, it, setSystemTime } from 'bun:test';
import { eq, inArray } from 'drizzle-orm';
import * as jose from 'jose';
import { app } from '../app';
import { db } from '../db/connection';
import { localAccounts, users } from '../db/schema';
import { checkPassword, setLocalAccount } from '../services/local-account.service';
import { changeUser } from '../services/user-change.service';
import { roleFor } from '../middleware/roles';
import { sessionEnded } from '../db/sessions';
import { endSession } from '../services/session.service';

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'development-secret-key-change-in-production');
const created: string[] = [];
const address = (name: string) => {
	const email = `${name}-${crypto.randomUUID().slice(0, 8)}@example.com`;
	created.push(email);
	return email;
};
const seconds = () => Math.floor(Date.now() / 1000);

afterAll(async () => {
	await db.delete(users).where(inArray(users.email, created));
	await db.delete(localAccounts).where(inArray(localAccounts.email, created));
});

/** A request with the session the BFF mints: `claims` as in src/lib/server/auth.ts */
type Claims = { email: string; provider: string; sub: string; auth_time: number; pwv?: number; signed_in_at?: number; sid?: string };
const withSession = async (claims: Claims, path = '/api/v1/users/me', method = 'GET') =>
	(
		await app.handle(
			new Request(`http://localhost${path}`, {
				method,
				headers: {
					authorization: `Bearer ${await new jose.SignJWT({ ...claims, name: claims.email })
						.setProtectedHeader({ alg: 'HS256' })
						.setSubject(claims.sub)
						.setIssuer('dwello')
						.setAudience('dwello-app')
						.setIssuedAt()
						.setExpirationTime('1h')
						.sign(secret)}`
				}
			})
		)
	).status;

describe('Sitzung nach dem Deaktivieren', () => {
	it('gilt nach dem wieder Aktivieren nicht mehr, eine neue Anmeldung schon', async () => {
		const email = address('reaktiviert');
		const [user] = await db.insert(users).values({ email, role: 'manager' }).returning({ id: users.id });
		const before = { email, provider: 'google', sub: email, auth_time: seconds() - 60 };
		expect(await withSession(before)).toBe(200);

		await changeUser(user.id, { active: false });
		await changeUser(user.id, { active: true });

		expect(await withSession(before)).toBe(401);
		expect(await withSession({ ...before, auth_time: seconds() + 1 })).toBe(200);
	});

	// security review: Google's auth_time is the sign-in at Google, often long ago or missing (1970); what counts is
	// when Dwello began the session
	it('gilt nach einer neuen Anmeldung über Google, auch wenn Google die Anmeldung nicht neu verlangt hat', async () => {
		const email = address('google');
		const [user] = await db.insert(users).values({ email, role: 'manager' }).returning({ id: users.id });
		await changeUser(user.id, { active: false });
		await changeUser(user.id, { active: true });

		expect(await withSession({ email, provider: 'google', sub: email, auth_time: 0, signed_in_at: seconds() + 1 })).toBe(200);
		expect(await withSession({ email, provider: 'google', sub: email, auth_time: 0, signed_in_at: seconds() - 60 })).toBe(401);
	});
});

describe('Sitzung eines Kontos mit Passwort', () => {
	const account = async (email: string) => {
		const [row] = await db.select().from(localAccounts).where(eq(localAccounts.email, email));
		return row;
	};

	it('trägt die Fassung des geprüften Passworts', async () => {
		const email = address('fassung');
		await setLocalAccount(email, 'ein-Passwort-1685');
		const signedIn = await checkPassword(email, 'ein-Passwort-1685');
		expect(signedIn.passwordVersion).toBe((await account(email)).passwordChangedAt.getTime());
	});

	it('endet mit einem neuen Passwort, auch wenn sie erst danach ausgestellt wurde', async () => {
		const email = address('zurueckgesetzt');
		await setLocalAccount(email, 'altes-Passwort-1685');
		const old = await account(email);
		const session = { email, provider: 'local', sub: `local:${old.id}`, pwv: old.passwordChangedAt.getTime() };
		expect(await withSession({ ...session, auth_time: seconds() })).toBe(200);

		await setLocalAccount(email, 'neues-Passwort-1685'); // while the sign-in with the old one is under way

		expect(await withSession({ ...session, auth_time: seconds() + 5 })).toBe(401);
		const fresh = await account(email);
		expect(await withSession({ ...session, pwv: fresh.passwordChangedAt.getTime(), auth_time: seconds() })).toBe(200);
	});
});

describe('Anfrage eines entfernten Kontos mit Passwort', () => {
	// the request passed the session check before the removal, and asks for its role after it
	it('wird abgewiesen und legt den Benutzer nicht neu an', async () => {
		const email = address('entfernt');

		expect(await roleFor({ email, provider: 'local' }, 'POST /api/v1/users')).toEqual([401, { message: 'Invalid or expired token' }]);
		expect(await db.select().from(users).where(eq(users.email, email))).toEqual([]);
	});

	it('legt den Betreiber mit seinem Konto mit Passwort als Administrator an', async () => {
		const email = address('betreiber');
		await db.insert(localAccounts).values({ email, passwordHash: 'x' });

		expect(await roleFor({ email, provider: 'local' }, 'POST /api/v1/users')).toBe('administrator');
	});
});

// #1701 (decided by the product owner): «Abmelden» ends this session on the server, also a copy of it; other sessions of
// the same user go on
describe('Sitzung nach dem Abmelden', () => {
	it('gilt nicht mehr, eine andere Sitzung desselben Benutzers schon', async () => {
		const email = address('abgemeldet');
		await db.insert(users).values({ email, role: 'manager' });
		const session = { email, provider: 'google', sub: email, auth_time: seconds() - 60, sid: crypto.randomUUID() };
		const other = { ...session, sid: crypto.randomUUID() };

		expect(await withSession(session, '/api/v1/auth/logout', 'POST')).toBe(200);

		expect(await withSession(session)).toBe(401);
		expect(await withSession(other)).toBe(200);
	});

	it('endet auch für einen Betrachter', async () => {
		const email = address('betrachter-ab');
		await db.insert(users).values({ email, role: 'viewer' });
		const session = { email, provider: 'google', sub: email, auth_time: seconds() - 60, sid: crypto.randomUUID() };

		expect(await withSession(session, '/api/v1/auth/logout', 'POST')).toBe(200);

		expect(await withSession(session)).toBe(401);
	});

	// fach review 1701 R-3 (Art. 6 Abs. 4 DSG): kept only as long as a session renewed before the sign-out can last
	it('vergisst die Kennung, sobald keine Sitzung von vorher mehr gelten kann', async () => {
		const [old, later] = [crypto.randomUUID(), crypto.randomUUID()];
		try {
			await endSession(old, 3600);
			expect(await sessionEnded(old)).toBe(true);

			setSystemTime(new Date(Date.now() + 2 * 3600 * 1000));
			await endSession(later, 3600);

			expect(await sessionEnded(old)).toBe(false);
			expect(await sessionEnded(later)).toBe(true);
		} finally {
			setSystemTime();
		}
	});
});
