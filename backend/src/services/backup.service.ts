/**
 * The Sicherung (#718, R1, O1): a pg_dump of the whole database (documents included, they are stored in it) and the keys of
 * the installation, encrypted to the confirmed Wiederherstellungscode, in BACKUP_DIR (the folder `backups` next to
 * docker-compose.prod.yml). Daily at 03:00 Swiss time, at start when the last one is older than a day, and before a
 * migration. The Wiederherstellung is a command of the Betreiber (scripts/restore.ts).
 */

import { spawn } from 'child_process';
import { createReadStream } from 'fs';
import { chmod, chown, copyFile, mkdtemp, open, readdir, rename, rm, unlink, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import pg from 'pg';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { migrate } from '../db/migrate';
import { DATABASE_URL, pool } from '../db/connection';
import {
	decryptFile,
	encryptStream,
	generateCode,
	normalizedCode,
	recipientOf
} from './backup-crypto';
import { CodedError } from './coded-error';
import { renderEmergencySheet } from './emergency-sheet';
import type { Language } from '../db/schema';

const DAY = 24 * 3600_000;
type Secrets = { encryption_key?: string; jwt_secret?: string };

const envSecrets = (): Secrets => ({
	encryption_key: process.env.ENCRYPTION_KEY,
	jwt_secret: process.env.JWT_SECRET
});

type Queryable = Pick<pg.Pool, 'query'>;

// the app's own database through its pool (the API, /health); another one (a test, a script) through a client of its own
async function withClient<T>(url: string, work: (client: Queryable) => Promise<T>) {
	if (url === DATABASE_URL) return work(pool);
	const client = new pg.Client({ connectionString: url });
	await client.connect();
	try {
		return await work(client);
	} finally {
		await client.end();
	}
}

type ConfirmedCode = { public_key: string; salt: string; mac_key: string | null; confirmed_at: Date };

/** The newest confirmed code; none before 0038 or before the landlord confirmed one */
const confirmedCode = (client: Queryable) =>
	client
		.query(`SELECT to_regclass('backup_codes') AS t`)
		.then(async ({ rows }) =>
			rows[0].t
				? ((
						await client.query(
							// mac_key read only where 0046 made it: the Sicherung before that migration runs without it
							`SELECT public_key, salt, to_jsonb(b) ->> 'mac_key' AS mac_key, confirmed_at FROM backup_codes b
								WHERE confirmed_at IS NOT NULL ORDER BY confirmed_at DESC LIMIT 1`
						)
					).rows[0] as ConfirmedCode | undefined)
				: undefined
		);

const swiss = (date: Date) => date.toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }); // «2026-10-28 03:00:00»
const stamp = (date: Date) => date.toISOString().slice(0, 19).replaceAll(':', '-') + 'Z';
const dateOf = (file: string) =>
	new Date(file.slice(7, 27).replace(/T(\d\d)-(\d\d)-(\d\d)Z/, 'T$1:$2:$3Z'));
const isBackup = (file: string) => /^dwello-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ\.backup$/.test(file);

/** The newest per Swiss day for the last 7 days with one, and the newest per month for the 12 months up to now */
function kept(files: string[], now: Date) {
	const newestFirst = [...files].sort().reverse();
	const newestPer = (key: (day: string) => string) => {
		const seen = new Set<string>();
		return newestFirst.filter(
			(file) => !seen.has(key(swiss(dateOf(file)))) && seen.add(key(swiss(dateOf(file))))
		);
	};
	const [year, month] = swiss(now).slice(0, 7).split('-').map(Number);
	const oldest = month === 12 ? `${year}-01` : `${year - 1}-${String(month + 1).padStart(2, '0')}`;
	return new Set([
		...newestPer((day) => day.slice(0, 10)).slice(0, 7),
		...newestPer((day) => day.slice(0, 7)).filter(
			(file) => swiss(dateOf(file)).slice(0, 7) >= oldest
		)
	]);
}

/** Makes a Sicherung in dir and deletes the ones the retention no longer keeps; returns its path */
// one Sicherung at a time: each removes the half files of a cut-off run, also those of one still writing
let previous: Promise<unknown> = Promise.resolve();

/** #1507: the connection for pg_dump and pg_restore in their environment: argv shows in `ps`, the password must not */
export function pgEnv(url: string, base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
	const { hostname, port, username, password, pathname, searchParams } = new URL(url);
	const sslmode = searchParams.get('sslmode');
	return {
		...base,
		PGHOST: decodeURIComponent(hostname),
		PGPORT: port || '5432',
		PGUSER: decodeURIComponent(username),
		PGPASSWORD: decodeURIComponent(password),
		PGDATABASE: decodeURIComponent(pathname.slice(1)),
		...(sslmode && { PGSSLMODE: sslmode })
	};
}

/** #1507: the header in front of the dump holds two secrets; its length comes from a file that may be crafted */
export const MAX_HEAD = 64 * 1024;
export async function readHead(file: string) {
	const handle = await open(file);
	try {
		const length = Buffer.alloc(4);
		await handle.read(length, 0, 4, 0);
		if (length.readUInt32BE() > MAX_HEAD) throw new Error('Die Sicherung ist beschädigt: Ihr Kopf ist zu gross.');
		const head = Buffer.alloc(length.readUInt32BE());
		await handle.read(head, 0, head.length, 4);
		return head;
	} finally {
		await handle.close();
	}
}

export function createBackup(url: string, dir: string, secrets: Secrets = envSecrets(), now = new Date()) {
	const run = previous.then(() => backUp(url, dir, secrets, now));
	previous = run.catch(() => {});
	return run;
}

async function backUp(url: string, dir: string, secrets: Secrets, now: Date) {
	return withClient(url, async (client) => {
		const code = await confirmedCode(client);
		if (!code) throw new Error('Keine Sicherung: Es ist kein Wiederherstellungscode bestätigt.');
		const run = (
			await client.query('INSERT INTO backup_runs (started_at) VALUES ($1) RETURNING id', [now])
		).rows[0].id;
		const file = join(dir, `dwello-${stamp(now)}.backup`);
		let stopDump = async () => {};
		try {
			// a run that was cut off (a restart, a full disk) leaves its half file; gone before it fills the disk again
			for (const half of await readdir(dir)) if (half.endsWith('.backup.part')) await unlink(join(dir, half));
			// without the rows of the codes: a new code waiting for its confirmation would be in it in plain text (the head
			// carries the code the Sicherung is made with instead)
			const dump = spawn('pg_dump', ['--format=custom', '--no-owner', '--no-acl', '--exclude-table-data=backup_codes'], {
				env: pgEnv(url)
			});
			let stderr = '';
			dump.stderr.on('data', (chunk) => (stderr += chunk));
			const exited = new Promise<number>((resolve, reject) =>
				dump.on('close', resolve).on('error', reject)
			);
			// its end, also a missing pg_dump, is then no longer the cause (718b review 2, C-14)
			stopDump = () => (dump.kill(), exited.then(() => {}, () => {}));
			const head = Buffer.from(
				JSON.stringify({ version: 1, createdAt: now.toISOString(), secrets, code })
			);
			const length = Buffer.alloc(4);
			length.writeUInt32BE(head.length);
			const payload = Readable.from(
				(async function* () {
					yield Buffer.concat([length, head]);
					yield* dump.stdout;
				})()
			);
			await encryptStream(payload, `${file}.part`, {
				publicKey: Buffer.from(code.public_key, 'base64'),
				salt: Buffer.from(code.salt, 'base64'),
				macKey: code.mac_key ? Buffer.from(code.mac_key, 'base64') : undefined
			});
			if ((await exited) !== 0) throw new Error(`pg_dump: ${stderr.trim()}`);
			await rename(`${file}.part`, file);
			const files = (await readdir(dir)).filter(isBackup);
			const keep = kept(files, now);
			for (const old of files) if (!keep.has(old)) await unlink(join(dir, old));
			await client.query('UPDATE backup_runs SET finished_at = now(), file = $2 WHERE id = $1', [
				run,
				file
			]);
			return file;
		} catch (error) {
			// a failure while encrypting stops reading its output: pg_dump would wait on it for good
			await stopDump();
			await rm(`${file}.part`, { force: true });
			await client.query('UPDATE backup_runs SET finished_at = now(), error = $2 WHERE id = $1', [
				run,
				String(error instanceof Error ? error.message : error)
			]);
			throw error;
		}
	});
}

/** Replaces database and keys with a Sicherung, then applies the migrations it does not have yet */
export async function restoreBackup(
	file: string,
	code: string,
	url: string,
	secretsDir: string,
	migrations: string,
	confirmUnsigned?: (warning: string) => boolean
) {
	const work = await mkdtemp(join(tmpdir(), 'dwello-restore-'));
	try {
		// check and decryption read this private copy: the file in the folder cannot be swapped in between (#1373)
		await copyFile(file, join(work, 'backup'));
		await decryptFile(join(work, 'backup'), code, join(work, 'plain'), confirmUnsigned);
		await rm(join(work, 'backup'));
		const head = await readHead(join(work, 'plain'));
		const { secrets, code: madeWith } = JSON.parse(head.toString()) as { secrets: Secrets; code?: ConfirmedCode };
		// the code in force stays in force: the landlord's newest Notfallblatt opens the Sicherungen that follow (#953)
		const inForce = await withClient(url, confirmedCode);
		await withClient(url, (client) =>
			client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
		);
		// pg_restore needs a name to connect; the password stays in the environment
		const restore = spawn('pg_restore', ['--no-owner', '--no-acl', '--exit-on-error', '--dbname', pgEnv(url, {}).PGDATABASE!], { env: pgEnv(url) });
		let stderr = '';
		restore.stderr.on('data', (chunk) => (stderr += chunk));
		// an early exit of pg_restore closes its stdin: its exit code and stderr name the cause, not the EPIPE
		void pipeline(createReadStream(join(work, 'plain'), { start: 4 + head.length }), restore.stdin).catch(() => {});
		if (
			(await new Promise<number>((resolve, reject) =>
				restore.on('close', resolve).on('error', reject)
			)) !== 0
		)
			throw new Error(`pg_restore: ${stderr.trim()}`);
		// the keys belong to the restored data, also when a later migration fails
		// only these two names: the restore runs as root, and a forged Sicherung must write nothing else (PR #940)
		for (const name of ['encryption_key', 'jwt_secret'] as const) {
			const value = secrets[name];
			if (typeof value !== 'string' || !value) continue;
			const path = join(secretsDir, name);
			await rm(path, { force: true });
			await writeFile(path, value, { mode: 0o400 });
			// the backend's user bun (1000) reads it, whatever owned the file before (an older installation: root, #1502); only root may hand it over
			await chown(path, 1000, 1000).catch((error) => {
				if (error.code !== 'EPERM') throw error;
			});
			await chmod(path, 0o400);
		}
		await migrate(url, migrations);
		// the code the Sicherung was made with (an older one has it in its table), then the one in force if newer
		for (const kept of [madeWith, inForce])
			if (kept)
				await withClient(url, (client) =>
					client.query(
						'INSERT INTO backup_codes (public_key, salt, mac_key, confirmed_at) SELECT $1, $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM backup_codes WHERE confirmed_at >= $4)',
						[kept.public_key, kept.salt, kept.mac_key, kept.confirmed_at]
					)
				);
	} finally {
		await rm(work, { recursive: true, force: true });
	}
}

const lastSuccess = async (client: Queryable) =>
	((
		await client.query(
			'SELECT max(started_at) AS at FROM backup_runs WHERE finished_at IS NOT NULL AND error IS NULL'
		)
	).rows[0].at as Date | null) ?? undefined;

/** off: no BACKUP_DIR; setup: no code confirmed yet; stale: no Sicherung succeeded for more than a day (since: the last
 * one, else the confirmation) */
export async function backupState(url: string, dir = process.env.BACKUP_DIR, now = new Date()) {
	if (!dir) return { backup: 'off' as const };
	return withClient(url, async (client) => {
		const code = await confirmedCode(client);
		if (!code) return { backup: 'setup' as const };
		const since = (await lastSuccess(client)) ?? code.confirmed_at;
		return {
			backup: now.getTime() - since.getTime() > DAY ? ('stale' as const) : ('ok' as const),
			since: since.toISOString()
		};
	});
}

/** Due when no Sicherung succeeded for a day, or after 03:00 Swiss time none did since then */
export function backupDue(last: Date | undefined, now: Date) {
	if (!last || now.getTime() - last.getTime() >= DAY) return true;
	const today = swiss(now);
	return today.slice(11) >= '03:00' && swiss(last) < `${today.slice(0, 10)} 03:00`;
}

/** One tick of the schedule: a Sicherung when a code is confirmed and one is due; returns its path */
export async function backupIfDue(url: string, dir: string, now = new Date()) {
	const due = await withClient(
		url,
		async (client) =>
			(await confirmedCode(client)) !== undefined && backupDue(await lastSuccess(client), now)
	);
	return due ? createBackup(url, dir, envSecrets(), now) : undefined;
}

/** At start and every 15 minutes (index.ts); a failure goes to the log and is tried again at the next tick */
export function startBackups(url: string, dir = process.env.BACKUP_DIR) {
	if (!dir) return;
	let running = false;
	const tick = async () => {
		if (running) return;
		running = true;
		try {
			const file = await backupIfDue(url, dir);
			if (file) console.log(`Sicherung erstellt: ${file}`);
		} catch (error) {
			console.error(`Sicherung fehlgeschlagen: ${error instanceof Error ? error.message : error}`);
		} finally {
			running = false;
		}
	};
	void tick();
	setInterval(tick, 15 * 60_000);
}

/** Before a migration (scripts/migrate.ts): a Sicherung, or none with a line in the log while no code is confirmed */
export async function backupBeforeMigration(
	url: string,
	dir = process.env.BACKUP_DIR,
	secrets = envSecrets()
) {
	if (!dir) return;
	if (!(await withClient(url, confirmedCode))) {
		console.log(
			'Keine Sicherung vor der Migration: Es ist noch kein Wiederherstellungscode bestätigt.'
		);
		return;
	}
	try {
		await createBackup(url, dir, secrets);
	} catch (error) {
		throw new Error(
			`Die Sicherung vor der Migration ist fehlgeschlagen; Dwello wendet keine Migration an. Ursache: ${error instanceof Error ? error.message : error}`,
			{ cause: error }
		);
	}
}

// a new code (#718, part 3) waits 30 minutes for its confirmation; the first one, at the setup, until it comes
const pendingCode = async () =>
	(
		await pool.query(
			`SELECT id, pending_code, salt, created_at,
				EXISTS (SELECT 1 FROM backup_codes WHERE confirmed_at IS NOT NULL) AS replacing
			FROM backup_codes WHERE confirmed_at IS NULL AND pending_code IS NOT NULL
				AND (created_at > now() - interval '30 minutes' OR NOT EXISTS (SELECT 1 FROM backup_codes WHERE confirmed_at IS NOT NULL))
			ORDER BY created_at DESC LIMIT 1`
		)
	).rows[0] as
		| { id: string; pending_code: string; salt: string; created_at: Date; replacing: boolean }
		| undefined;

async function savePendingCode() {
	const code = generateCode();
	const { publicKey, salt } = await recipientOf(code);
	await pool.query('INSERT INTO backup_codes (public_key, salt, pending_code) VALUES ($1, $2, $3)', [
		publicKey.toString('base64'),
		salt.toString('base64'),
		code
	]);
	return (await pendingCode())!;
}

const shown = (pending: { pending_code: string; created_at: Date }) => ({
	code: pending.pending_code,
	createdAt: pending.created_at.toISOString()
});

/** «Sicherung einrichten» (#718, A8): the state, and while no code is confirmed the one to show, made on the first call */
export async function backupSetup() {
	const state = await backupState(DATABASE_URL);
	if (state.backup === 'off') return state;
	const pending = (await pendingCode()) ?? (state.backup === 'setup' ? await savePendingCode() : undefined);
	return pending ? { ...state, ...shown(pending) } : state;
}

/** A new code in place of any not confirmed yet (#718, part 3), shown as GET shows it until its confirmation */
export async function replacePendingCode() {
	await pool.query('DELETE FROM backup_codes WHERE confirmed_at IS NULL');
	await savePendingCode();
	return backupSetup();
}

/** The landlord typed the shown code again: from now on Dwello backs up, and it forgets every code it showed (718b R-3) */
export async function confirmBackupCode(typed: string) {
	const pending = await pendingCode();
	// a new code not confirmed within 30 minutes: the code from before applies (fach review 718c-2 V-1)
	if (!pending && (await pool.query('SELECT 1 FROM backup_codes WHERE confirmed_at IS NULL')).rowCount)
		throw new CodedError('BACKUP_CODE_EXPIRED', 'The new code expired before its confirmation');
	const shown = normalizedCode(pending?.pending_code ?? '');
	const code = normalizedCode(typed);
	// what is missing, not «does not match» (#947): a long press on a phone selects only the first group
	if (!code) throw new CodedError('BACKUP_CODE_EMPTY', 'No code typed');
	if (code.length < shown.length)
		throw new CodedError('BACKUP_CODE_INCOMPLETE', 'The code is incomplete', { typed: code.length, of: shown.length });
	if (!pending || code !== shown) throw new CodedError('BACKUP_CODE_MISMATCH', 'The code does not match the one shown');
	// the key that signs the Sicherungen (#1373), made here: also for a code shown before 0046
	const { macKey } = await recipientOf(pending.pending_code, Buffer.from(pending.salt, 'base64'));
	await pool.query(
		'UPDATE backup_codes SET confirmed_at = now(), pending_code = NULL, mac_key = $2 WHERE id = $1',
		[pending.id, macKey.toString('base64')]
	);
	await pool.query('DELETE FROM backup_codes WHERE confirmed_at IS NULL');
	// the first Sicherung with this code right away, not at the next night's run (fach review 718c V-1)
	if (process.env.BACKUP_DIR)
		void createBackup(DATABASE_URL, process.env.BACKUP_DIR, envSecrets()).catch((error) =>
			console.error(`Sicherung fehlgeschlagen: ${error instanceof Error ? error.message : error}`)
		);
	return backupState(DATABASE_URL);
}

/** The Notfallblatt of the code still to confirm; after the confirmation Dwello no longer knows it */
export async function emergencySheet(language: Language, address: string) {
	const pending = await pendingCode();
	if (!pending) throw new CodedError('BACKUP_NO_CODE', 'No code to confirm');
	return renderEmergencySheet(pending.pending_code, pending.created_at, address, language, pending.replacing);
}
