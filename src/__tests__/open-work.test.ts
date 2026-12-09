import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

/** Keeps open work in one place (CLAUDE.md, "Open work"): GitHub issues, non-functional ones with an nfr: category label */
const skippedNames = [
	'node_modules',
	'.git',
	'.svelte-kit',
	'build',
	'coverage',
	'test-results',
	'playwright-report',
	'.features-gen'
];
const skippedPaths = [
	'docs/archive',
	'.claude/skills',
	'src/lib/paraglide'
];

function files(dir: string, ext: RegExp): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = dir === '.' ? name : join(dir, name);
		if (skippedNames.includes(name) || skippedPaths.includes(path)) return [];
		if (statSync(path).isDirectory()) return files(path, ext);
		return ext.test(name) ? [path] : [];
	});
}

const marker = 'TODO(fachlich ' + 'prüfen';

describe('Offene Arbeit an einem Ort', () => {
	it('führt keine Checkliste in einer Datei: sie steht in der Beschreibung des Pull Requests', () => {
		const lists = files('.', /\.md$/).filter((path) => /^\s*- \[ \]/m.test(readFileSync(path, 'utf8')));
		expect(lists).toEqual([]);
	});

	// #1495: plan, session archive and reports live in the pull request, the old ones on the branch archive/reviews
	it('hält weder Plan noch Session-Archiv noch Review-Berichte im Repository', () => {
		const kept = ['implementation_plan.md', 'docs/archive/sessions', 'docs/reviews'].filter(existsSync);
		expect(kept).toEqual([]);
	});

	it('nennt bei jedem fachlichen Marker sein Issue', () => {
		const withoutIssue = [
			'src',
			'backend/src',
			'backend/migrations',
			'backend/demo',
			'tests'
		].flatMap((dir) =>
			files(dir, /\.(ts|svelte|js|mjs|json|feature|sql)$/).flatMap((path) =>
				readFileSync(path, 'utf8')
					.split('\n')
					.map((line, i) => ({ line, at: `${path}:${i + 1}` }))
					.filter(({ line }) => line.includes(marker) && !line.includes(`${marker}, #`))
					.map(({ at }) => at)
			)
		);
		expect(withoutIssue).toEqual([]);
	});

	it('führt nicht-funktionale Punkte als Issues, nicht mehr in offene-punkte.md (#648)', () => {
		expect(existsSync('docs/design/offene-punkte.md')).toBe(false);
	});
});
