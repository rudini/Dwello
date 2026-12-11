import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
const ci = read('.github/workflows/ci.yml');

// #1534: Dependabot security updates cannot write bun.lock, so CI reports an advisory itself
describe('Sicherheitsmeldungen zu Abhängigkeiten', () => {
	it('prüft Frontend und Backend mit bun audit ab hoher Schwere und nimmt nur den Fund zu SvelteKit 3 (#1493) aus', () => {
		const steps = ci.slice(ci.indexOf('- name: Dependency advisories'));
		const frontend = steps.slice(0, steps.indexOf('\n      - name: Dependency advisories (backend)'));
		const backend = steps.slice(frontend.length, steps.indexOf('\n      - ', frontend.length + 10));
		expect(frontend).toContain('run: bun audit --audit-level=high --ignore GHSA-3r8g-jcqq-3p5j');
		expect(backend).toContain('run: bun audit --audit-level=high\n');
		expect(backend).toContain('working-directory: backend');
		expect(ci.match(/bun audit [^\n]*--ignore/g)).toHaveLength(1);
	});

	it('nennt in dependabot.yml, warum Sicherheitsmeldungen über CI laufen', () => {
		expect(read('.github/dependabot.yml')).toContain('cannot write bun.lock');
	});
});
