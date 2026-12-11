import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
const ci = read('.github/workflows/ci.yml');

// #1534: Dependabot security updates cannot write bun.lock, so CI reports an advisory itself
describe('Sicherheitsmeldungen zu Abhängigkeiten', () => {
	it('prüft Frontend und Backend mit bun audit ab hoher Schwere und nimmt nur den Fund zu SvelteKit 3 (#1493) aus', () => {
		const step = ci.slice(ci.indexOf('- name: Dependency advisories'));
		const run = step.slice(0, step.indexOf('\n      - ', 10));
		expect(run).toContain('bun audit --audit-level=high --ignore GHSA-3r8g-jcqq-3p5j\n');
		expect(run).toContain('cd backend && bun audit --audit-level=high\n');
		expect(run.match(/--ignore/g)).toHaveLength(1);
	});

	it('nennt in dependabot.yml, warum Sicherheitsmeldungen über CI laufen', () => {
		expect(read('.github/dependabot.yml')).toContain('cannot write bun.lock');
	});
});
