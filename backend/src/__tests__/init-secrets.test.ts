/**
 * The keys of an installation (#577): docker/init-secrets.sh runs before Dwello starts and writes the JWT secret,
 * the database password and the encryption key of stored secrets (#580) into the volume once; nobody types a key.
 * A value the operator sets in .env (older installations) wins.
 */

import { afterEach, describe, expect, it } from 'bun:test';
import { chmodSync, existsSync, mkdirSync, readdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const SCRIPT = join(import.meta.dir, '../../../docker/init-secrets.sh');
const KEYS = ['jwt_secret', 'db_password', 'encryption_key'];
let dir = '';
afterEach(() => rmSync(dir, { recursive: true, force: true }));

// the script gets the key directory and the database's data directory (a fresh one is empty)
function run(env: Record<string, string> = {}) {
	const result = Bun.spawnSync(['sh', SCRIPT, dir, join(dir, 'pgdata')], { env: { PATH: process.env.PATH!, ...env } });
	if (result.exitCode !== 0) throw new Error(result.stderr.toString());
}
const read = (key: string) => readFileSync(join(dir, key), 'utf8');

describe('Schlüssel der Installation', () => {
	// #718: the folder of the Sicherung next to docker-compose.prod.yml, written by the backend's user bun (1000)
	it('legt den Ordner der Sicherung an, nur für den Betreiber und die Gruppe', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		const result = Bun.spawnSync(['sh', SCRIPT, dir, join(dir, 'pgdata'), join(dir, 'backups')], { env: { PATH: process.env.PATH! } });
		expect(result.exitCode).toBe(0);
		expect(statSync(join(dir, 'backups')).mode & 0o777).toBe(0o750);
	});

	// the frontend and backend run as their own users (Dockerfile, backend/Dockerfile): they read the keys, only the
	// script writes them; the volume is mounted into Dwello's containers only
	it('erzeugt jeden Schlüssel lang und zufällig, änderbar nur vom Skript', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		run();

		for (const key of KEYS) {
			expect(read(key)).toMatch(/^[A-Za-z0-9]{43,}$/);
			expect(statSync(join(dir, key)).mode & 0o777).toBe(0o400);
		}
		expect(new Set(KEYS.map(read)).size).toBe(3);
	});

	it('behält die Schlüssel bei jedem weiteren Start', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		run();
		const first = KEYS.map(read);

		run();

		expect(KEYS.map(read)).toEqual(first);
	});

	it('nimmt den Schlüssel und das Datenbankpasswort aus der .env einer älteren Installation', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		run();
		const encryption = read('encryption_key');

		run({ JWT_SECRET: 'ein-geheimer-Schluessel-aus-der-env-0123456789', POSTGRES_PASSWORD: 'passwort-aus-der-env' });

		expect(read('jwt_secret')).toBe('ein-geheimer-Schluessel-aus-der-env-0123456789');
		expect(read('db_password')).toBe('passwort-aus-der-env');
		expect(read('encryption_key')).toBe(encryption);
	});

	// #1502: keys of an older installation were readable by everyone
	it('schränkt die Schlüssel einer älteren Installation ein', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		run();
		for (const key of KEYS) chmodSync(join(dir, key), 0o444);

		run();

		for (const key of KEYS) expect(statSync(join(dir, key)).mode & 0o777).toBe(0o400);
	});

	// #1502: a database made with the old default password «dwello» is no longer opened silently with it
	it('bricht ab, wenn eine bestehende Datenbank kein Passwort hat', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		mkdirSync(join(dir, 'pgdata'));
		writeFileSync(join(dir, 'pgdata', 'PG_VERSION'), '16\n');

		expect(() => run()).toThrow(/POSTGRES_PASSWORD/);
		expect(existsSync(join(dir, 'db_password'))).toBe(false);
	});

	it('übernimmt das Passwort einer bestehenden Datenbank aus der .env', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		mkdirSync(join(dir, 'pgdata'));
		writeFileSync(join(dir, 'pgdata', 'PG_VERSION'), '16\n');

		run({ POSTGRES_PASSWORD: 'dwello' });

		expect(read('db_password')).toBe('dwello');
	});

	// #1502: each service gets its own volume with only the key it reads
	it('legt jedem Dienst nur seinen eigenen Schlüssel ab', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		const own = ['frontend', 'postgres', 'updater'].map((name) => join(dir, name));
		const result = Bun.spawnSync(['sh', SCRIPT, dir, join(dir, 'pgdata'), join(dir, 'backups'), ...own], { env: { PATH: process.env.PATH! } });
		expect(result.exitCode).toBe(0);

		const only = (folder: string, key: string) => {
			expect(readdirSync(folder)).toEqual([key]);
			expect(readFileSync(join(folder, key), 'utf8')).toBe(read(key));
			expect(statSync(join(folder, key)).mode & 0o777).toBe(0o400);
		};
		only(own[0], 'jwt_secret');
		only(own[1], 'db_password');
		only(own[2], 'encryption_key');
	});

	it('gleicht die Schlüssel der Dienste bei jedem Start an', () => {
		dir = mkdtempSync(join(tmpdir(), 'dwello-secrets-'));
		const own = ['frontend', 'postgres', 'updater'].map((name) => join(dir, name));
		const start = (env: Record<string, string> = {}) =>
			Bun.spawnSync(['sh', SCRIPT, dir, join(dir, 'pgdata'), join(dir, 'backups'), ...own], { env: { PATH: process.env.PATH!, ...env } });
		start();

		expect(start({ JWT_SECRET: 'ein-neuer-Schluessel-0123456789-0123456789' }).exitCode).toBe(0);

		expect(readFileSync(join(own[0], 'jwt_secret'), 'utf8')).toBe('ein-neuer-Schluessel-0123456789-0123456789');
	});
});
