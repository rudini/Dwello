/**
 * Konto mit Passwort (#576): the public check the sign-in page sends through the BFF, and the accounts a signed-in
 * Liegenschaftsverwalter (or the E2E stack) sets; the Betreiber uses `bun run account` instead
 */

import { Elysia, t } from 'elysia';
import { llmConfig } from '../config/llm';
import { localAccounts } from '../db/schema';
import { refusedWith } from '../services/coded-error';
import { refuseTooLong } from '../services/text-length';
import { checkPassword, deleteLocalAccount, hasLocalAccount, setLocalAccount } from '../services/local-account.service';
import { setUpFirstAccount } from '../services/setup.service';

const STATUS: Record<string, number> = {
	INVALID_CREDENTIALS: 401,
	ACCOUNT_LOCKED: 423,
	USER_DEACTIVATED: 403, // #1527: after the right password
	PASSWORD_TOO_SHORT: 400,
	EMAIL_UNUSABLE: 400,
	SETUP_CODE_INVALID: 403,
	SETUP_DONE: 409
};

const refused = refusedWith(STATUS);

// #1701: `browser`, the token of a known browser (cookie «dwello_device»)
const credentials = t.Object({
	email: t.String({ minLength: 1, maxLength: 255 }),
	password: t.String({ maxLength: 1024 }),
	browser: t.Optional(t.String({ maxLength: 200 }))
});

/** Before the auth middleware: no session yet */
export const passwordSignInRoutes = new Elysia({ prefix: '/api/v1/auth/password' })
	.get('/', async () => ({ available: await hasLocalAccount() }))
	.post(
		'/',
		async ({ body, set }) => {
			try {
				return await checkPassword(body.email, body.password, body.browser);
			} catch (error) {
				return refused(error, set);
			}
		},
		{ body: credentials }
	);

/** Before the auth middleware: the setup of a fresh installation (#577) */
export const setupRoutes = new Elysia({ prefix: '/api/v1/setup' })
	// #620: the KI is chosen at the setup only while the operator did not set it
	.get('/', async () => ({ needed: !(await hasLocalAccount()), kiChoice: !llmConfig.byOperator }))
	.post(
		'/',
		async ({ body, set }) => {
			try {
				const account = await setUpFirstAccount(body.code, body.email, body.password, body.ki);
				set.status = 201;
				return account;
			} catch (error) {
				return refused(error, set);
			}
		},
		{
			body: t.Composite([
				t.Object({ email: t.String({ minLength: 1 }), password: credentials.properties.password }),
				t.Object({ code: t.String({ maxLength: 64 }), ki: t.Optional(t.Union([t.Literal('local'), t.Literal('none')])) })
			]),
			beforeHandle: refuseTooLong(localAccounts) // #1306: an address longer than its column, at its field
		}
	);

export const localAccountRoutes = new Elysia({ prefix: '/api/v1/local-accounts' })
	.put(
		'/',
		async ({ body, set }) => {
			try {
				await setLocalAccount(body.email, body.password);
			} catch (error) {
				return refused(error, set);
			}
			return { email: body.email.trim().toLowerCase() };
		},
		{ body: credentials }
	)
	.delete('/:email', async ({ params, set }) => {
		set.status = (await deleteLocalAccount(decodeURIComponent(params.email))) ? 204 : 404;
		return null;
	});
