import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
});
