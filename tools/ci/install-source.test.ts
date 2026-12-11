import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// #1503: the files the installer downloads and then runs come over https; only this machine may use plain http (a test)
const run = (script: string, source: string) =>
	spawnSync('bash', [script], { env: { ...process.env, DWELLO_SOURCE: source, HOME: '/nonexistent' }, encoding: 'utf8', timeout: 10_000 });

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
