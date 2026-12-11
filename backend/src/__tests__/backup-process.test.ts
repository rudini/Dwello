import { describe, expect, it } from 'bun:test';
import { mkdtemp, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { MAX_HEAD, pgEnv, readHead } from '../services/backup.service';

describe('pg_dump und pg_restore', () => {
	// #1507: argv is visible in `ps` and /proc/<pid>/cmdline
	it('bekommen die Verbindung in der Umgebung, das Passwort nicht in den Argumenten', () => {
		const env = pgEnv('postgres://dw%40user:p%2Fw@db.example:5433/dwello?sslmode=require', {});

		expect(env).toEqual({ PGHOST: 'db.example', PGPORT: '5433', PGUSER: 'dw@user', PGPASSWORD: 'p/w', PGDATABASE: 'dwello', PGSSLMODE: 'require' });
	});
});

describe('Kopf der Sicherung', () => {
	const fileWith = async (length: number, body = Buffer.alloc(0)) => {
		const file = join(await mkdtemp(join(tmpdir(), 'head-')), 'plain');
		const size = Buffer.alloc(4);
		size.writeUInt32BE(length);
		await writeFile(file, Buffer.concat([size, body]));
		return file;
	};

	it('liest einen Kopf bis zur Grenze', async () => {
		expect((await readHead(await fileWith(2, Buffer.from('{}')))).toString()).toBe('{}');
	});

	it('weist eine Länge über der Grenze ab, bevor sie Speicher belegt', async () => {
		await expect(readHead(await fileWith(0xffffffff))).rejects.toThrow('zu gross');
		await expect(readHead(await fileWith(MAX_HEAD + 1))).rejects.toThrow('zu gross');
	});
});
