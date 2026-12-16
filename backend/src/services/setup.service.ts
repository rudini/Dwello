/**
 * The setup on the first visit (#577): while no Konto mit Passwort exists, whoever knows the Einrichtungscode from the
 * Protokoll des Servers creates the first one. The code is made on each start (SETUP_CODE fixes it for the tests) and
 * never leaves the server but through its log; 5 wrong codes lock the setup for 15 minutes (fach review 577 R-5).
 */

import { timingSafeEqual } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/connection';
import { localAccounts, users } from '../db/schema';
import { actFor } from './acting-user';
import { recordAudit } from './audit-log.service';
import { CodedError } from './coded-error';
import { hasLocalAccount, setLocalAccount } from './local-account.service';
import { llmConfig } from '../config/llm';
import { saveKiSettings } from './ki-settings.service';

const MAX_WRONG_CODES = 5;
const LOCK_MS = 15 * 60_000;
// without 0/O and 1/I, which read alike; 32 signs, so the low 5 bits of a random byte pick each equally often
const SIGNS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 8 signs, 40 bits: with 5 tries per 15 minutes beyond guessing */
export function newSetupCode(): string {
	const signs = [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => SIGNS[byte & 31]).join('');
	return `${signs.slice(0, 4)}-${signs.slice(4)}`;
}

let made: string | undefined;
const setupCode = () => process.env.SETUP_CODE ?? (made ??= newSetupCode());
const normal = (code: string) => code.trim().toUpperCase();
// #1509: the same time for every wrong code
const sameCode = (a: string, b: string) => {
	const [left, right] = [Buffer.from(a), Buffer.from(b)];
	return left.length === right.length && timingSafeEqual(left, right);
};

let wrongCodes = 0;
let lockedUntil = 0;

/** For the tests: every test starts without wrong codes */
export function resetSetupAttempts() {
	wrongCodes = 0;
	lockedUntil = 0;
}

/** On start: the code goes into the Protokoll des Servers, only while Dwello still has to be set up */
export async function announceSetupCode() {
	if (await hasLocalAccount()) return;
	console.log(`[setup] Einrichtungscode: ${setupCode()} (Dwello einrichten: die Adresse von Dwello im Browser öffnen)`);
}

const done = () => new CodedError('SETUP_DONE', 'Dwello ist schon eingerichtet.');

export async function setUpFirstAccount(code: string, email: string, password: string, ki: 'local' | 'none' = 'local') {
	const account = await createFirstAccount(code, email, password);
	// #620: «Später entscheiden» means no KI until one is chosen under «Einstellungen» › «KI»; the operator's choice stays
	if (ki === 'none' && !llmConfig.byOperator) await saveKiSettings({ mode: 'none' });
	return account;
}

async function createFirstAccount(code: string, email: string, password: string) {
	// once set up, no request waits for the lock (code review 577 C-2)
	if (await hasLocalAccount()) throw done();
	return db.transaction(async (tx) => {
		// one setup at a time, two at once could each find no account yet; check and insert on the transaction's own
		// connection, so a waiting setup holds one connection only
		await tx.execute(sql`SELECT pg_advisory_xact_lock(577)`);
		if (await hasLocalAccount(tx)) throw done();
		if (Date.now() < lockedUntil)
			throw new CodedError('SETUP_LOCKED', 'Die Einrichtung ist gesperrt.', { until: new Date(lockedUntil).toISOString() });
		if (!sameCode(normal(code), normal(setupCode()))) {
			if (++wrongCodes >= MAX_WRONG_CODES) {
				lockedUntil = Date.now() + LOCK_MS;
				wrongCodes = 0;
				console.warn('[setup] Einrichtung nach falschen Einrichtungscodes gesperrt', { until: new Date(lockedUntil).toISOString() });
			}
			throw new CodedError('SETUP_CODE_INVALID', 'Der Einrichtungscode stimmt nicht.');
		}
		await setLocalAccount(email, password, tx);
		// #1527: the account of the setup is the first Administrator, whatever ALLOWED_EMAILS says
		const address = email.trim().toLowerCase();
		await tx.insert(users).values({ email: address, role: 'administrator' }).onConflictDoUpdate({ target: users.email, set: { role: 'administrator', active: true } });
		actFor(address); // #1529 (Fachprüfung 1529-1 V-1): the entry names the person who set Dwello up
		await recordAudit('user_added_setup', { email: address, role: 'administrator' }, tx);
		const [account] = await tx
			.select({ id: localAccounts.id, email: localAccounts.email, changed: localAccounts.passwordChangedAt })
			.from(localAccounts)
			.where(eq(localAccounts.email, email.trim().toLowerCase()));
		return { sub: `local:${account.id}`, email: account.email, name: account.email, passwordVersion: account.changed.getTime() };
	});
}
