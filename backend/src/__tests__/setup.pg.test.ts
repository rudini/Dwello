/**
 * The setup on the first visit (#577): while no Konto mit Passwort exists, the Einrichtungscode from the server log
 * creates the first one; after that the setup is closed (real PostgreSQL database)
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { app } from '../app';
import { sql } from 'drizzle-orm';
import { llmConfig } from '../config/llm';
import { newSetupCode } from '../services/setup.service';
import { callApi } from './helpers/auth';
import { expectRejection } from './helpers/records';
import { db } from '../db/connection';
import { eq } from 'drizzle-orm';
import { localAccounts, users } from '../db/schema';

const CODE = 'TEST-CODE';

const setUp = (body: object) =>
	app.handle(
		new Request('http://localhost/api/v1/setup', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		})
	);
const codeOf = async (response: Response) => ((await response.json()) as { code: string }).code;
const account = { email: 'verwalterin@dwello.test', password: 'ein-langes-Passwort' };

// test files run one after another and each removes its accounts: here the database starts without one
beforeEach(async () => {
	process.env.SETUP_CODE = CODE;
	await db.delete(localAccounts);
});
afterEach(async () => {
	delete process.env.SETUP_CODE;
	delete process.env.ALLOWED_EMAILS;
	await db.delete(localAccounts);
	await db.delete(users).where(eq(users.email, account.email));
});

describe('Einrichtung', () => {
	it('sagt, dass Dwello noch einzurichten ist, solange es kein Konto mit Passwort gibt', async () => {
		const response = await app.handle(new Request('http://localhost/api/v1/setup'));

		expect(await response.json()).toEqual({ needed: true, kiChoice: true });
	});

	it('legt mit dem Einrichtungscode das erste Konto mit Passwort an und nennt es', async () => {
		const response = await setUp({ code: CODE, ...account });

		expect(response.status).toBe(201);
		expect(await response.json()).toEqual({ sub: expect.stringMatching(/^local:/), email: account.email, name: account.email, passwordVersion: expect.any(Number) });
		expect((await db.select().from(localAccounts)).map((row) => row.email)).toEqual([account.email]);
	});

	// #1527 (code review 1527-1 C-2): the account of the setup is the first Administrator, also in the public demo
	it('macht das Konto der Einrichtung zum aktiven Administrator, auch mit ALLOWED_EMAILS=*', async () => {
		process.env.ALLOWED_EMAILS = '*';
		await setUp({ code: CODE, ...account });

		expect(await db.select({ role: users.role, active: users.active }).from(users).where(eq(users.email, account.email))).toEqual([
			{ role: 'administrator', active: true }
		]);
	});

	it('nimmt den Einrichtungscode unabhängig von Gross- und Kleinschreibung und Leerzeichen an', async () => {
		expect((await setUp({ code: ` ${CODE.toLowerCase()} `, ...account })).status).toBe(201);
	});

	it('lehnt einen falschen Einrichtungscode ab und legt kein Konto an', async () => {
		const response = await setUp({ code: 'FALS-CHER', ...account });

		expect(response.status).toBe(403);
		expect(await codeOf(response)).toBe('SETUP_CODE_INVALID');
		expect(await db.select().from(localAccounts)).toEqual([]);
	});

	it('lehnt einen Code mit Umlaut gleicher Länge wie der Einrichtungscode als falsch ab', async () => {
		const response = await setUp({ code: `${CODE.slice(0, -1)}ä`, ...account });

		expect(response.status).toBe(403);
		expect(await codeOf(response)).toBe('SETUP_CODE_INVALID');
	});

	it('verlangt auch hier ein Passwort mit mindestens 8 Zeichen', async () => {
		const response = await setUp({ code: CODE, email: account.email, password: 'kurz' });

		expect(response.status).toBe(400);
		expect(await codeOf(response)).toBe('PASSWORD_TOO_SHORT');
	});

	// code review 577 C-5: an address the session check would refuse is a refusal the page can name, not a failure
	it('lehnt eine E-Mail-Adresse ab, mit der Dwello keine Sitzung gälte', async () => {
		const response = await setUp({ code: CODE, email: 'verwalter@localhost', password: account.password });

		expect(response.status).toBe(400);
		expect(await codeOf(response)).toBe('EMAIL_UNUSABLE');
		expect(await db.select().from(localAccounts)).toEqual([]);
	});

	// #1306: an address longer than its column is refused at its field, as the forms since #1201, not as a general 422
	it('lehnt eine zu lange E-Mail-Adresse bei ihrem Feld ab und legt kein Konto an', async () => {
		const response = await setUp({ code: CODE, email: `${'a'.repeat(244)}@example.com`, password: account.password });

		await expectRejection(response, 400, 'Some fields are not valid', 'TEXT_TOO_LONG', { field: 'email', max: 255, length: 256 }, [
			{ code: 'TEXT_TOO_LONG', params: { field: 'email', max: 255, length: 256 } }
		]);
		expect(await db.select().from(localAccounts)).toEqual([]);
	});

	it('ist nach der Einrichtung geschlossen, auch mit dem richtigen Code', async () => {
		await setUp({ code: CODE, ...account });

		const again = await setUp({ code: CODE, email: 'fremd@dwello.test', password: 'ein-anderes-Passwort' });

		expect(again.status).toBe(409);
		expect(await codeOf(again)).toBe('SETUP_DONE');
		expect(await (await app.handle(new Request('http://localhost/api/v1/setup'))).json()).toMatchObject({ needed: false });
		expect((await db.select().from(localAccounts)).map((row) => row.email)).toEqual([account.email]);
	});

	// fach review 577 R-5 (Art. 8 DSG): the code is long enough, and guessing it is stopped
	it('erzeugt einen Einrichtungscode aus 8 gut lesbaren Zeichen', () => {
		const codes = Array.from({ length: 20 }, newSetupCode);

		for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
		expect(new Set(codes).size).toBe(20);
	});

	// #1701 (decided by the product owner): wrong codes of others never keep the operator out; each one waits instead
	it('sperrt die Einrichtung nach falschen Einrichtungscodes nicht, der richtige Code geht weiter', async () => {
		const wrong = Promise.all(Array.from({ length: 3 }, () => setUp({ code: 'FALS-CHER', ...account })));
		const start = performance.now();

		expect((await setUp({ code: CODE, ...account })).status).toBe(201);
		expect(performance.now() - start).toBeLessThan(1000);
		expect((await wrong).map((response) => response.status)).toEqual(Array(3).fill(403));
	}, 10_000);

	// security review 1701: parallel wrong codes wait one after another, so guessing in parallel is no faster
	it('beantwortet gleichzeitige falsche Einrichtungscodes nacheinander', async () => {
		const start = performance.now();

		await Promise.all(Array.from({ length: 3 }, () => setUp({ code: 'FALS-CHER', ...account })));

		expect(performance.now() - start).toBeGreaterThanOrEqual(3000);
	}, 10_000);

	it('antwortet auf einen falschen Einrichtungscode erst nach einer Sekunde', async () => {
		const start = performance.now();

		await setUp({ code: 'FALS-CHER', ...account });

		expect(performance.now() - start).toBeGreaterThanOrEqual(1000);
	});

	it('gibt den Einrichtungscode nie heraus', async () => {
		const answer = JSON.stringify(await (await app.handle(new Request('http://localhost/api/v1/setup'))).json());

		expect(answer).not.toContain(CODE);
	});

	// code review 577 C-2: each setup holds a connection while it waits for the lock; the check must not need another
	it('beantwortet mehr gleichzeitige Einrichtungen, als die Datenbank Verbindungen hat', async () => {
		const started = Date.now();
		const answers = await Promise.all(
			Array.from({ length: 25 }, (_, n) => setUp({ code: CODE, email: `n${n}@dwello.test`, password: 'ein-langes-Passwort' }))
		);

		expect(answers.map((answer) => answer.status).sort()).toEqual([201, ...Array(24).fill(409)]);
		expect(Date.now() - started).toBeLessThan(5000);
	}, 30_000);

	it('legt bei gleichzeitigen Einrichtungen nur ein Konto an', async () => {
		const answers = await Promise.all(
			['a', 'b', 'c'].map((name) => setUp({ code: CODE, email: `${name}@dwello.test`, password: 'ein-langes-Passwort' }))
		);

		expect(answers.filter((answer) => answer.status === 201)).toHaveLength(1);
		expect(await db.select().from(localAccounts)).toHaveLength(1);
	});
});

// #620: bei der Einrichtung nur «Lokale KI» oder «Später entscheiden»; ein Anbieter folgt unter «Einstellungen» › «KI»
describe('KI bei der Einrichtung', () => {
	const kiMode = async () => ((await (await callApi('/api/v1/ki-settings')).json()) as { mode: string }).mode;
	afterEach(async () => {
		Object.assign(llmConfig, { byOperator: false });
		await db.execute(sql`DELETE FROM ki_settings`);
		await db.execute(sql`DELETE FROM audit_log WHERE action = 'ki_setting_changed'`);
	});

	it('verschiebt die KI auf später: keine KI, bis eine gewählt ist', async () => {
		expect((await setUp({ code: CODE, ...account, ki: 'none' })).status).toBe(201);

		expect(await kiMode()).toBe('none');
	});

	it('behält mit der lokalen KI die lokale KI', async () => {
		expect((await setUp({ code: CODE, ...account, ki: 'local' })).status).toBe(201);

		expect(await kiMode()).toBe('local');
	});

	it('bietet keine Wahl, wenn der Betreiber die KI festgelegt hat, und ändert sie nicht', async () => {
		Object.assign(llmConfig, { byOperator: true });

		const needed = await app.handle(new Request('http://localhost/api/v1/setup'));
		const created = await setUp({ code: CODE, ...account, ki: 'none' });

		expect(created.status).toBe(201);
		expect(await needed.json()).toEqual({ needed: true, kiChoice: false });
		expect((await db.execute(sql`SELECT * FROM ki_settings`)).rows).toEqual([]);
	});
});
