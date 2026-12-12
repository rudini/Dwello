import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// #1503: the files the installer downloads and then runs come over https; only this machine may use plain http (a test)
// The script runs in an empty folder with stand-ins for what it calls: `docker` works, `curl` and `sudo` fail at once, so
// it never reaches the network or the repository
const home = mkdtempSync(join(tmpdir(), 'install-source-'));
const bin = join(home, 'bin');
mkdirSync(bin);
for (const [name, status] of Object.entries({ docker: 0, curl: 1, sudo: 1, open: 1, brew: 1 })) {
	writeFileSync(join(bin, name), `#!/bin/sh\nexit ${status}\n`);
	chmodSync(join(bin, name), 0o755);
}
afterAll(() => rmSync(home, { recursive: true, force: true }));
const run = (script: string, source: string) =>
	spawnSync('bash', [join(process.cwd(), script)], {
		cwd: home,
		env: { ...process.env, DWELLO_SOURCE: source, HOME: home, PATH: `${bin}:${process.env.PATH}` },
		encoding: 'utf8',
		timeout: 10_000
	});

describe.each(['install/linux.sh', 'install/macos.sh'])('%s', (script) => {
	it.each(['http://raw.example.com/main', 'ftp://raw.example.com', 'raw.example.com', 'http://localhost.evil.example/x', 'http://localhost:@evil.example/', 'http://localhost:80@evil.example/'])('verweigert die Quelle %s', (source) => {
		const result = run(script, source);

		expect(result.status).toBe(1);
		expect(result.stderr).toContain('https');
	});

	it.each(['https://raw.githubusercontent.com/rudini/Dwello/main', 'http://localhost:8080', 'http://127.0.0.1:8080/x'])('lässt die Quelle %s zu', (source) => {
		expect(run(script, source).stderr).not.toContain('only over https');
	});
});

// #1503: compose.yaml starts a root container, so the installer runs it only when its SHA-256 matches the one published
// next to it. `curl` here serves the files of a folder and `docker` writes down what it was asked to run.
describe.each(['install/linux.sh', 'install/macos.sh'])('%s: Prüfsumme von compose.yaml', (script) => {
	const served = join(home, 'served');
	const compose = 'services: {}\n';
	const sum = (text: string) => createHash('sha256').update(text).digest('hex');
	const serve = (checksum: string) => {
		rmSync(join(home, 'dwello'), { recursive: true, force: true });
		rmSync(join(home, 'docker.log'), { force: true });
		mkdirSync(served, { recursive: true });
		writeFileSync(join(served, 'compose.yaml'), compose);
		writeFileSync(join(served, 'compose.yaml.sha256'), `${checksum}  compose.yaml\n`);
		writeFileSync(join(bin, 'curl'), `#!/bin/sh\nwhile [ $# -gt 0 ]; do case $1 in -o) out=$2; shift;; http*) url=$1;; esac; shift; done\n[ "$out" = /dev/null ] && { echo 000; exit 0; }\ncp "${served}/$(basename "$url")" "$out"\n`);
		writeFileSync(join(bin, 'open'), '#!/bin/sh\nexit 0\n');
		writeFileSync(join(bin, 'docker'), `#!/bin/sh\necho "$@" >> "${join(home, 'docker.log')}"\n`);
	};
	const started = () => existsSync(join(home, 'docker.log')) && readFileSync(join(home, 'docker.log'), 'utf8').includes('up -d');

	it('startet Dwello mit der passenden Prüfsumme', () => {
		serve(sum(compose));
		const result = run(script, 'http://localhost:8080');

		expect(result.status, result.stderr).toBe(0);
		expect(started()).toBe(true);
	});

	// the installer is run again to update: what ran until now stays until the new file is proven
	it('lässt ein vorhandenes compose.yaml, wenn die Prüfsumme nicht passt', () => {
		serve(sum('services: {evil: {}}\n'));
		mkdirSync(join(home, 'dwello'), { recursive: true });
		writeFileSync(join(home, 'dwello', 'compose.yaml'), 'services: {old: {}}\n');
		const result = run(script, 'http://localhost:8080');

		expect(result.status).toBe(1);
		expect(readFileSync(join(home, 'dwello', 'compose.yaml'), 'utf8')).toBe('services: {old: {}}\n');
	});

	it('lässt ein vorhandenes compose.yaml, wenn die Prüfsumme nicht ladbar ist', () => {
		serve(sum(compose));
		rmSync(join(served, 'compose.yaml.sha256'));
		mkdirSync(join(home, 'dwello'), { recursive: true });
		writeFileSync(join(home, 'dwello', 'compose.yaml'), 'services: {old: {}}\n');
		const result = run(script, 'http://localhost:8080');

		expect(result.status).toBe(1);
		expect(readFileSync(join(home, 'dwello', 'compose.yaml'), 'utf8')).toBe('services: {old: {}}\n');
	});

	it('startet Dwello nicht, wenn die Prüfsumme nicht passt', () => {
		serve(sum('services: {evil: {}}\n'));
		const result = run(script, 'http://localhost:8080');

		expect(result.status).toBe(1);
		expect(result.stderr).toContain('checksum');
		expect(started()).toBe(false);
	});
});

// #1503: Windows PowerShell gives the body of a download without a text type (a release asset ending in .sha256) as bytes
// in `.Content`, so the checksum is read from the saved file, never from `.Content`
describe('install/windows.ps1: Prüfsumme von compose.yaml', () => {
	const script = readFileSync(join(process.cwd(), 'install/windows.ps1'), 'utf8');

	it('liest die Prüfsumme aus einer gespeicherten Datei', () => {
		expect(script).toMatch(/-OutFile \$tmp\\compose\.yaml\.sha256/);
		expect(script).toContain('Move-Item');
		expect(script).not.toMatch(/sha256[^\n]*\)\.Content/);
	});
});
