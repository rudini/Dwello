import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LIMITS, oversized } from './check.mjs';

function repo(sizes: Record<string, number>) {
	const root = mkdtempSync(join(tmpdir(), 'claude-md-'));
	for (const [file, limit] of Object.entries(LIMITS)) {
		mkdirSync(join(root, file, '..'), { recursive: true });
		writeFileSync(join(root, file), 'x'.repeat(sizes[file] ?? limit));
	}
	return root;
}

describe('CLAUDE.md Grössenlimit', () => {
	it('meldet keine Datei, die genau am Limit liegt', () => {
		expect(oversized(repo({}))).toEqual([]);
	});
	it('meldet Datei, Grösse und Limit einer zu grossen Datei', () => {
		expect(oversized(repo({ 'backend/CLAUDE.md': 5121 }))).toEqual([
			{ file: 'backend/CLAUDE.md', limit: 5120, size: 5121 }
		]);
	});
	it('hält die echten Dateien unter ihrem Limit', () => {
		expect(oversized('.')).toEqual([]);
	});
});
