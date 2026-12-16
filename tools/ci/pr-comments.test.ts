import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
const ci = read('.github/workflows/ci.yml');
/** One job of ci.yml, up to the next job */
function job(name: string) {
	const rest = ci.slice(ci.indexOf(`\n  ${name}:\n`) + 1);
	const end = rest.slice(1).search(/\n {2}[a-z-]+:\n/);
	return end === -1 ? rest : rest.slice(0, end + 1);
}

describe('Kommentare zu Pull Requests aus Forks (#1274)', () => {
	it('baut Screenshots und Prüfbericht im Lauf des Pull Requests für jeden Pull Request ohne Schreibrecht', () => {
		for (const name of ['ui-screenshots', 'review-comment']) {
			const text = job(name);
			expect(text).not.toContain('head.repo.full_name == github.repository');
			expect(text).not.toMatch(/: write/);
			expect(text).not.toContain('git push');
			expect(text).not.toContain('createComment');
		}
		expect(job('ui-screenshots')).toContain('persist-credentials: false');
		expect(job('ui-screenshots')).toMatch(/uses: actions\/upload-artifact@[0-9a-f]{40} # v7\.\d+\.\d+\n {8}with:\n {10}name: ui-screenshots/);
	});

	const comments = read('.github/workflows/pr-comments.yml');

	it('schreibt die Kommentare aus einem Workflow von main, der nur die Artefakte des Laufs liest', () => {
		expect(comments).toMatch(/on:\n {2}workflow_run:\n {4}workflows: \[CI\]\n {4}types: \[completed\]/);
		expect(comments).toMatch(/^permissions: \{\}$/m);
		expect(comments).toContain('run-id: ${{ github.event.workflow_run.id }}');
		// the pull request by the run's head commit, not by a number the artifact could claim
		expect(comments).toContain('select(.head.sha == env.SHA)');
		for (const marker of ['<!-- review-report -->', '<!-- ui-screenshots -->']) expect(comments).toContain(marker);
	});

	it('führt keinen Code des Pull Requests oder seiner Artefakte aus', () => {
		const runs = comments.split('\n').filter((line) => /\b(bun|bunx|node|npm|npx|sh|bash|source)\b/.test(line) && !line.trim().startsWith('#'));
		expect(runs.filter((line) => /\b(node|bun|bunx) /.test(line))).toEqual([
			expect.stringContaining('bun install --frozen-lockfile'),
			expect.stringContaining('node "$GITHUB_WORKSPACE/trusted/tools/open-work/check-issues.mjs"')
		]);
		expect(comments).toMatch(/- run: bun install --frozen-lockfile\n(?: {8}.*\n)*? {8}working-directory: trusted\n/);
		// only the checked PNG files of the artifact reach the branch ui-screenshots
		expect(comments).toContain('cp "${shots[@]}" "shots/$DIR/"');
	});

	// #1510: the artifact is the pull request's; its names become file paths and image addresses
	it('nimmt aus dem Artefakt der Screenshots nur Namen aus Buchstaben, Ziffern, _ und -, nie einen Pfad', () => {
		expect(comments).toContain("if (!/^[\\w-]+$/.test(name)) return [];");
		// the title is shown as text: no HTML, no link of its own
		expect(comments).toContain(".replace(/[<>]/g, '').replace(/\\]\\(/g, '] (')");
		expect(comments.indexOf('.test(name)')).toBeLessThan(comments.indexOf('fs.existsSync(`ui-screenshots/${name}.png`)'));
	});

	it('prüft Änderungen an Prüfdateien mit dem Skript von main und setzt dafür einen Status am Pull Request', () => {
		expect(comments).toContain('-f context="Gate check (main)"');
		// exactly the commit the status goes on, not the pull request's head at the time of the job (review 1274-review-1 C-1)
		expect(comments).toContain('git -C trusted fetch origin "$SHA"');
		expect(comments).toContain('git -C trusted worktree add --detach ../pr "$SHA"');
		// run from trusted/, so the script resolves its packages only from main's node_modules; git works on the pull request's tree (C-3)
		expect(comments).toMatch(/\(cd trusted && GIT_DIR="\$\(git -C \.\.\/pr rev-parse --absolute-git-dir\)" GIT_WORK_TREE="\$GITHUB_WORKSPACE\/pr" /);
		// the screenshot comment names the commit of the run, whose files it published (C-2)
		expect(comments).not.toContain('pr.head.sha');
	});
});

describe('Kommentare aus Daten eines Forks (Fallback-Review von #1386)', () => {
	const comments = read('.github/workflows/pr-comments.yml');

	it('kürzt die Liste der gleich gebliebenen Seiten und beendet die Kürzung spätestens bei null Screenshots', () => {
		expect(comments).toContain("unchanged.join(', ').slice(0, 2000)");
		expect(comments).toContain('count > 0 && listed.length + same.length > 60000');
		// one title of shots.txt cannot fill the comment either (review 1274b-review-1 C-1)
		expect(comments).toContain("const [name, rawTitle] = line.split('\\t').map((part) => part.slice(0, 200));");
	});

	it('liest höchstens 300 Screenshots und kürzt den fertigen Kommentar unter die Grenze von GitHub (Fallback-Review von #1391)', () => {
		expect(comments).toMatch(/fs\.readFileSync\('ui-screenshots\/shots\.txt', 'utf8'\)\.split\('\\n'\)\.filter\(Boolean\)\.slice\(0, 300\)/);
		expect(comments).toContain(").replace(/@(?=[\\w-])/g, '@\\u200b').slice(0, 65000);");
		// the PDF pages come from the artifact too, and the job ends after 10 minutes whatever it reads (review 1274b-review-3 C-3)
		expect(comments).toMatch(/const pdfPages = fs\.readdirSync\('ui-screenshots'\)\.filter\(.*\)\.sort\(\)\.slice\(0, 300\);/);
		expect(comments).toMatch(/runs-on: ubuntu-latest\n {4}timeout-minutes: 10\n/);
	});

	it('macht @-Erwähnungen in beiden Kommentaren unwirksam', () => {
		expect(comments.split("replace(/@(?=[\\w-])/g, '@\\u200b')").length - 1).toBe(2);
	});
});

// #1698: the artifact is the pull request's; the branch ui-screenshots, which every clone fetches, gets only bounded images
describe('Screenshots, die auf den Branch ui-screenshots kommen', () => {
	const lines = read('.github/workflows/pr-comments.yml').split('\n');
	const from = lines.findIndex((line) => line.includes('# only regular PNG files of the artifact'));
	const to = lines.findIndex((line, i) => i > from && line.includes('[ "${#shots[@]}" -gt 0 ] || exit 0'));
	const filter = lines.slice(from, to + 1).map((line) => line.trim()).join('\n');
	const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

	/** The filter run in a new folder that setUp fills: its output and what it wrote to GITHUB_OUTPUT (Gemini review: the
	 * folder is removed again) */
	function run(setUp: (dir: string) => void) {
		const dir = mkdtempSync(join(tmpdir(), 'shots-'));
		try {
			setUp(dir);
			const output = join(dir, 'output');
			writeFileSync(output, '');
			const out = execFileSync('bash', ['-eo', 'pipefail', '-c', `${filter}\nprintf '%s\\n' "\${shots[@]##*/}"`], {
				cwd: dir,
				encoding: 'utf8',
				env: { ...process.env, GITHUB_OUTPUT: output }
			});
			return { out, output: readFileSync(output, 'utf8') };
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	}

	/** The files the step would publish from an artifact with these files, or «none» */
	function published(files: Record<string, Buffer | { link: string }>) {
		const { out } = run((dir) => {
			const shots = join(dir, 'artifacts/ui-screenshots/ui-screenshots');
			mkdirSync(shots, { recursive: true });
			for (const [name, content] of Object.entries(files))
				if (Buffer.isBuffer(content)) writeFileSync(join(shots, name), content);
				else symlinkSync(content.link, join(shots, name));
		});
		return out.includes('none published') ? 'none' : out.trim().split('\n').filter(Boolean).sort();
	}

	it('nimmt nur echte PNG-Dateien, keine andere Datei und keinen Link', () => {
		expect(published({ 'a.png': PNG, 'b.png': Buffer.from('kein Bild'), 'c.png': { link: '/etc/passwd' } })).toEqual(['a.png']);
	});

	// code review C-2: a link in place of the folder would take files from outside the artifact; Gemini review: and the
	// comment, which reads that folder, is skipped too
	it('nimmt nichts aus einem Ordner, der ein Link ist, und kommentiert ihn nicht', () => {
		const { out, output } = run((dir) => {
			const elsewhere = join(dir, 'elsewhere');
			mkdirSync(elsewhere);
			writeFileSync(join(elsewhere, 'a.png'), PNG);
			mkdirSync(join(dir, 'artifacts/ui-screenshots'), { recursive: true });
			symlinkSync(elsewhere, join(dir, 'artifacts/ui-screenshots/ui-screenshots'));
		});
		expect(out.trim()).toBe('');
		expect(output).toContain('over=true');
	});

	// code review C-1: the comment links only images that were published
	it('kommentiert keine Bilder, die über den Grenzen nicht veröffentlicht wurden', () => {
		expect(read('.github/workflows/pr-comments.yml')).toContain("if: steps.shots.outcome == 'success' && steps.publish.outputs.over != 'true'");
	});

	it('veröffentlicht nichts über 300 Dateien, über 5 MB je Datei oder 100 MB zusammen', () => {
		const many = Object.fromEntries(Array.from({ length: 301 }, (_, i) => [`s${i}.png`, PNG]));
		expect(published(many)).toBe('none');
		expect(published({ 'gross.png': Buffer.concat([PNG, Buffer.alloc(5_000_000)]) })).toBe('none');
		// code review C-3: up to the bound itself (5 MB = 5,000,000 bytes, 100 MB = 100,000,000 bytes)
		expect(published({ 'genau.png': Buffer.concat([PNG, Buffer.alloc(5_000_000 - 8)]) })).toEqual(['genau.png']);
		const fifth = Buffer.concat([PNG, Buffer.alloc(5_000_000 - 8)]);
		expect(published(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`s${i}.png`, fifth])))).toHaveLength(20);
		const big = Buffer.concat([PNG, Buffer.alloc(4_900_000)]);
		expect(published(Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`s${i}.png`, big])))).toBe('none');
		expect(published(Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`s${i}.png`, PNG])))).toHaveLength(300);
	});
});
