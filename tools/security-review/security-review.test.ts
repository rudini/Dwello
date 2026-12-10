import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const script = readFileSync(path('./security-review.sh'), 'utf8');
const agent = readFileSync(path('../../.claude/agents/security-reviewer.md'), 'utf8');

describe('Security-Review', () => {
	it('liest das Skill an einem vollen, festen Commit, der nur im Skript steht', () => {
		expect(script).toMatch(/^SKILL_SHA=[0-9a-f]{40}$/m);
		const sha = /^SKILL_SHA=(\w+)$/m.exec(script)![1];
		expect(script.split(sha)).toHaveLength(2);
	});

	it('gibt dem Subagenten nur Lese-Tools, keine Shell und kein Schreiben', () => {
		expect(agent).toMatch(/^tools: Read, Grep, Glob$/m);
		expect(agent).toMatch(/^model: opus$/m);
	});

	it('lehnt einen unbekannten Modus ab, bevor es etwas holt', () => {
		const result = spawnSync('bash', [path('./security-review.sh'), 'other', '.', '.'], { encoding: 'utf8' });
		expect(result.status).toBe(2);
		expect(result.stderr).toContain('usage:');
	});

	it('endet mit Status 2 und lässt ein übergebenes Verzeichnis ohne Skill-Kopie unberührt', () => {
		const given = mkdtempSync(join(tmpdir(), 'security-review-'));
		writeFileSync(join(given, 'mine.txt'), 'x');
		try {
			const result = spawnSync('bash', [path('./security-review.sh'), 'packet', '.', join(given, 'out')], {
				encoding: 'utf8',
				env: { ...process.env, SECURITY_AUDIT_SKILL_DIR: given }
			});
			expect(result.status).toBe(2);
			expect(existsSync(join(given, 'mine.txt'))).toBe(true);
		} finally {
			rmSync(given, { recursive: true, force: true });
		}
	});
});
