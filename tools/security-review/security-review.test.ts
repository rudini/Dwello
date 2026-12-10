import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const script = readFileSync(path('./security-review.sh'), 'utf8');
const agent = readFileSync(path('../../.claude/agents/security-reviewer.md'), 'utf8');

describe('security review', () => {
	it('reads the skill at one full pinned commit, named only in the script', () => {
		expect(script).toMatch(/^SKILL_SHA=[0-9a-f]{40}$/m);
		const sha = /^SKILL_SHA=(\w+)$/m.exec(script)![1];
		expect(script.split(sha)).toHaveLength(2);
	});

	it('gives the subagent read-only tools, no shell and no write', () => {
		expect(agent).toMatch(/^tools: Read, Grep, Glob$/m);
		expect(agent).toMatch(/^model: opus$/m);
	});

	it('refuses an unknown mode before it fetches anything', () => {
		const result = spawnSync('bash', [path('./security-review.sh'), 'other', '.', '.'], { encoding: 'utf8' });
		expect(result.status).toBe(2);
		expect(result.stderr).toContain('usage:');
	});

	it('fails with status 2 and keeps a directory it was given when that is no copy of the skill', () => {
		const given = mkdtempSync(join(tmpdir(), 'security-review-'));
		writeFileSync(join(given, 'mine.txt'), 'x');
		const result = spawnSync('bash', [path('./security-review.sh'), 'packet', '.', join(given, 'out')], {
			encoding: 'utf8',
			env: { ...process.env, SECURITY_AUDIT_SKILL_DIR: given }
		});
		expect(result.status).toBe(2);
		expect(existsSync(join(given, 'mine.txt'))).toBe(true);
	});
});
