import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
