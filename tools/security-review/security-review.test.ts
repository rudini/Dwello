import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { shortComment, writeShortComment } from './short-comment.mjs';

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

// #1705 (decided by the product owner): the pull request is public; it gets the findings in short form only
describe('Kurzform des Berichts', () => {
	const finding = {
		title: 'Ein Titel',
		severity: 'low',
		confidence: 'high',
		file: 'backend/src/x.ts',
		line: 7,
		blocking: false,
		attacker: 'GEHEIM-angreifer',
		path: 'GEHEIM-pfad',
		missing_control: 'GEHEIM-kontrolle',
		impact: 'GEHEIM-folge',
		fix: 'GEHEIM-behebung'
	};

	it('nennt Titel, Schwere, Sicherheit und Ort, aber keinen Angriffsweg', () => {
		const comment = shortComment({ findings: [finding], threat_model_updates: ['GEHEIM-modell'], notes: 'GEHEIM-notiz' });

		expect(comment).toContain('| S-1 | low | high | `backend/src/x.ts:7` | Ein Titel |');
		expect(comment).not.toContain('GEHEIM');
	});

	it('sagt, wenn ein Befund blockiert, und wenn es keine Befunde gibt', () => {
		expect(shortComment({ findings: [{ ...finding, blocking: true }] })).toContain('1 blocking finding');
		expect(shortComment({ findings: [] })).toContain('no findings');
	});

	// code review 1705 C-1: a review that did not run or saw only part of the change never reads as passed
	it('nennt einen Teil-Review unvollständig, auch ohne Befunde', () => {
		expect(shortComment({ findings: [], summary: { coverage: { complete: false } } })).toContain('incomplete');
	});

	it('schreibt «not completed», wenn das Gate kein Ergebnis hinterliess', () => {
		const out = mkdtempSync(join(tmpdir(), 'security-review-'));
		try {
			writeShortComment(out);
			expect(readFileSync(join(out, 'review-comment.md'), 'utf8')).toContain('not completed');
			writeFileSync(join(out, 'review-result.json'), '{ kaputt');
			writeShortComment(out);
			expect(readFileSync(join(out, 'review-comment.md'), 'utf8')).toContain('not completed');
			// outside review 1706 G-1: the gate's exit status decides, whatever the result holds
			writeFileSync(join(out, 'review-result.json'), '{}');
			writeShortComment(out);
			expect(readFileSync(join(out, 'review-comment.md'), 'utf8')).toContain('not completed');
			writeFileSync(join(out, 'review-result.json'), '{ "findings": [] }');
			writeShortComment(out, 2);
			expect(readFileSync(join(out, 'review-comment.md'), 'utf8')).toContain('not completed');
			writeShortComment(out, 4);
			expect(readFileSync(join(out, 'review-comment.md'), 'utf8')).toContain('incomplete');
		} finally {
			rmSync(out, { recursive: true, force: true });
		}
	});
});
