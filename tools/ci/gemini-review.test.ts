import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const WORKFLOW = fileURLToPath(new URL('../../.github/workflows/gemini-review.yml', import.meta.url));

/** The script of the step «Review the diff», as the runner gets it */
function script() {
	const lines = readFileSync(WORKFLOW, 'utf8').split('\n');
	const body = lines.slice(lines.findIndex((line) => line.trimEnd().endsWith('run: |')) + 1);
	const end = body.findIndex((line) => line.trim() !== '' && !line.startsWith(' '.repeat(10)));
	return body
		.slice(0, end < 0 ? undefined : end)
		.map((line) => line.slice(10))
		.join('\n');
}

/** A value of the job's env, as the workflow sets it */
const env = (name: string) =>
	readFileSync(WORKFLOW, 'utf8').match(new RegExp(`^ {6}${name}: (.+)$`, 'm'))?.[1] ?? '';

// gh answers pull request 7 with head «headsha»; `reviews` are REVIEWS, filtered by the call's --jq; the comments hold
// CHANGED are the files changed since the last review's commit; the reviewer report, updated at REPORT_AT, from the REPORT_CALL-th call on
const gh = `#!/bin/bash
echo "gh $*" >> "$LOG"
report() {
  echo x >> report-calls
  if [ "$(wc -l < report-calls)" -lt "$REPORT_CALL" ]; then echo '[]'; return; fi
  jq -n --arg at "$REPORT_AT" '[{user: {type: "Bot"}, updated_at: $at,
    body: "<!-- review-report -->\\n## Reviewer report\\nNeue Tabelle: mieter"}]'
}
case "$*" in
  *--paginate\\ repos/rudini/Dwello/issues/7/comments*) report ;;
  *compare/*) [ -z "$COMPARE_FAILS" ] || exit 1; printf '%s\\n' $CHANGED ;;
  *statuses/*|*issues/*/comments*|*reviews\\ -f\\ event*) ;;
  *pulls/7/reviews*) jq -r "\${@: -1}" <<< "$REVIEWS" ;;
  *pulls/7/files*) if [[ "$*" == *--jq* ]]; then [ -z "$OWN_FAILS" ] || [[ "$*" != *"'.[].filename'"* && "$*" != *" .[].filename" ]] || exit 1; printf '%s\\n' $OWN; else echo '[]'; fi ;;
  *contents/*) exit 1 ;;
  *--jq\\ .draft*) echo false ;;
  *--jq\\ .head.repo.full_name*) echo "\${HEAD_REPO:-rudini/Dwello}" ;;
  *--jq\\ .head.sha*) echo headsha ;;
  *pulls/7\\ --jq*) printf '%s\\n' '# Titel' '## Type' 'fix' '## Decisions' 'Keine' '## Risks' 'Keine' ;;
esac
`;

/** Runs the step after CI finished and returns its folder (request.json) and the gh calls it made */
function run({
	reviews = [] as { user: { login: string; type: string }; body: string; id?: number; commit_id?: string }[],
	changed = '' as string,
	own = undefined as string | undefined,
	compareFails = false,
	ownFails = false,
	apiKey = 'key',
	headRepo = 'rudini/Dwello',
	reportCall = 1,
	reportAt = '2026-11-09T10:02:00Z',
	answer = `echo 'data: {"choices":[{"delta":{"content":"No issues found"}}]}'
echo 'data: {"choices":[{"delta":{}}],"usage":{"prompt_tokens":1200,"completion_tokens":300,"cost":0.0081}}'`
} = {}) {
	const dir = mkdtempSync(join(tmpdir(), 'gemini-review-'));
	const bin = join(dir, 'bin');
	mkdirSync(bin);
	const tool = (name: string, body: string) => {
		writeFileSync(join(bin, name), body);
		chmodSync(join(bin, name), 0o755);
	};
	tool('gh', gh);
	tool('sleep', '#!/bin/bash\n');
	tool('curl', `#!/bin/bash\necho "$*" >> "$LOG.curl"\n${answer}\n`);
	const log = join(dir, 'gh.log');
	writeFileSync(log, '');
	writeFileSync(`${log}.curl`, '');
	spawnSync('bash', ['-eo', 'pipefail', '-c', script()], {
		cwd: dir,
		env: {
			PATH: `${bin}:${process.env.PATH}`,
			LOG: log,
			PR: '7',
			GH_REPO: 'rudini/Dwello',
			GITHUB_EVENT_NAME: 'workflow_run',
			GITHUB_SERVER_URL: 'https://github.com',
			GITHUB_REPOSITORY: 'rudini/Dwello',
			GITHUB_RUN_ID: '1',
			OPENROUTER_API_KEY: apiKey,
			MODEL: env('MODEL'),
			REASONING_EFFORT: env('REASONING_EFFORT'),
			MAX_DIFF_BYTES: '400000',
			MAX_FILES_BYTES: '200000',
			CI_DONE: '2026-11-09T10:00:00Z',
			HEAD_REPO: headRepo,
			REPORT_CALL: String(reportCall),
			REPORT_AT: reportAt,
			CHANGED: changed,
			OWN: own ?? changed,
			OWN_FAILS: ownFails ? '1' : '',
			COMPARE_FAILS: compareFails ? '1' : '',
			REVIEWS: JSON.stringify(reviews)
		}
	});
	const curl = readFileSync(`${log}.curl`, 'utf8');
	const tries = curl.split('\n').length - 1;
	return { dir, tries, curl, calls: readFileSync(log, 'utf8').split('\n') };
}

/** The commit statuses the step set */
const statuses = (options?: Parameters<typeof run>[0]) =>
	run(options).calls.filter((call) => call.includes('/statuses/'));

const passed = expect.stringMatching(
	/statuses\/headsha -f state=success -f context=Outside review -f description=/
);
const failed = expect.stringMatching(
	/statuses\/headsha -f state=failure -f context=Outside review -f description=No review/
);

// #1121: the ruleset of main requires «Outside review», so a pull request merges only after its review
describe('gemini-review: Status «Outside review»', () => {
	// #1557: the body the step posts, not a hand-written one, so the marker it writes is the one it searches for
	it('setzt den Status, wenn Gemini schon geprüft hat, ohne erneut zu prüfen', () => {
		const body = readFileSync(join(run().dir, 'body.md'), 'utf8');
		const { calls } = run({ reviews: [{ user: { login: 'github-actions[bot]', type: 'Bot' }, body }] });
		expect(calls.filter((call) => call.includes('/statuses/'))).toEqual([passed]);
		expect(calls.some((call) => call.includes('-f event=COMMENT'))).toBe(false);
	});

	// #1510: a fork's pull request is neither sent to the paid model nor released by the workflow
	it('schickt einen Pull Request aus einem Fork nicht an das Modell und setzt den Status auf fehlgeschlagen', () => {
		const result = run({ headRepo: 'fremd/Dwello' });
		expect(result.curl).toBe('');
		expect(result.calls.filter((call) => call.includes('/statuses/'))).toEqual([
			expect.stringMatching(/statuses\/headsha -f state=failure -f context=Outside review -f description=Pull request from a fork/)
		]);
		expect(result.calls.some((call) => call.includes('-f event=COMMENT'))).toBe(false);
	});

	it('setzt den Status, nachdem Gemini geprüft hat', () => {
		expect(statuses()).toEqual([passed]);
	});

	// #1495, #1571: Gemini is the only outside reviewer; a Copilot review does not replace it
	it('prüft mit Gemini, auch wenn Copilot schon geprüft hat', () => {
		const reviews = [{ user: { login: 'copilot-pull-request-reviewer[bot]', type: 'Bot' }, body: '## Pull request overview' }];
		const { calls } = run({ reviews });
		expect(calls.some((call) => call.includes('-f event=COMMENT'))).toBe(true);
	});

	// #1571: without a review the status is not green, so the pull request cannot merge
	it('setzt den Status auf fehlgeschlagen, wenn der Schlüssel fehlt', () => {
		expect(statuses({ apiKey: '' })).toEqual([failed]);
	});

	it('setzt den Status auf fehlgeschlagen und sagt, wie man freigibt, wenn OpenRouter zweimal ablehnt', () => {
		const { calls, tries } = run({
			answer: `echo '{"error":{"code":429,"message":"Rate limit exceeded"}}'\nexit 22`
		});
		expect(tries).toBe(2);
		expect(calls.filter((call) => call.includes('/statuses/'))).toEqual([failed]);
		expect(calls.join('\n')).toMatch(/No review: OpenRouter refused the request: .*Rate limit exceeded[\s\S]*re-run this workflow/);
	});

	it('setzt den Status auf fehlgeschlagen, wenn der Strom mit einem Fehler endet', () => {
		const { calls } = run({ answer: `echo 'data: {"error":{"message":"Provider returned error"}}'` });
		expect(calls.filter((call) => call.includes('/statuses/'))).toEqual([failed]);
		expect(calls.join('\n')).toContain('OpenRouter answered with an error: Provider returned error');
	});

	it('setzt den Status auf fehlgeschlagen, wenn Gemini zweimal ohne Prüfung antwortet', () => {
		const { calls, tries } = run({
			answer: `echo 'data: {"choices":[{"delta":{"content":"<tool_call>read_file</tool_call>"}}]}'`
		});
		expect(tries).toBe(2);
		expect(calls.filter((call) => call.includes('/statuses/'))).toEqual([failed]);
		expect(calls.join('\n')).toContain('Gemini answered without a review');
	});

	it('prüft ein zweites Mal, wenn der erste Versuch abgelehnt wird', () => {
		const answer = `if [ "$(wc -l < "$LOG.curl")" = 1 ]; then exit 22; fi
echo 'data: {"choices":[{"delta":{"content":"No issues found"}}]}'`;
		const { calls, tries } = run({ answer });
		expect(tries).toBe(2);
		expect(calls.filter((call) => call.includes('/statuses/'))).toEqual([passed]);
	});
});

// #1593: app code changed after the last review needs a new review on the new head
describe('gemini-review: erneute Prüfung nach Änderung am App-Code', () => {
	const review = () => ({
		user: { login: 'github-actions[bot]', type: 'Bot' },
		body: readFileSync(join(run().dir, 'body.md'), 'utf8'),
		id: 1,
		commit_id: 'oldsha'
	});
	const reviewedAgain = (changed: string) => {
		const { calls } = run({ reviews: [review()], changed });
		return calls.some((call) => call.includes('-f event=COMMENT'));
	};

	it('prüft den neuen Stand, wenn danach App-Code geändert wurde', () => {
		expect(reviewedAgain('backend/src/services/payment-choice.ts tests/unit/a.test.ts')).toBe(true);
	});

	it('setzt den Status bis zur neuen Prüfung nicht auf erfolgreich', () => {
		const { calls } = run({ reviews: [review()], changed: 'src/lib/api.ts' });
		const states = calls.filter((call) => call.includes('/statuses/'));
		expect(states[0]).toContain('state=pending');
		expect(states.at(-1)).toEqual(passed);
	});

	it('prüft den neuen Stand, wenn der Vergleich nicht möglich ist', () => {
		const { calls } = run({ reviews: [review()], compareFails: true });
		expect(calls.some((call) => call.includes('-f event=COMMENT'))).toBe(true);
	});

	it('prüft den neuen Stand, wenn die Dateien des Pull Requests nicht gelesen werden können', () => {
		const { calls } = run({ reviews: [review()], changed: 'tests/unit/a.test.ts', ownFails: true });
		expect(calls.some((call) => call.includes('-f event=COMMENT'))).toBe(true);
	});

	it('prüft nicht erneut, wenn der Review schon den aktuellen Stand betraf', () => {
		const { calls } = run({ reviews: [{ ...review(), commit_id: 'headsha' }], changed: 'src/lib/api.ts' });
		expect(calls.some((call) => call.includes('-f event=COMMENT'))).toBe(false);
	});

	it('prüft nicht erneut, wenn App-Code nur durch einen Merge von main kam', () => {
		const { calls } = run({ reviews: [review()], changed: 'src/lib/api.ts', own: 'tests/unit/a.test.ts' });
		expect(calls.some((call) => call.includes('-f event=COMMENT'))).toBe(false);
	});

	it('prüft nicht erneut, wenn danach nur Tests, Docs, Texte oder .claude geändert wurden', () => {
		const changed = 'tests/unit/a.test.ts tests/e2e/features/a.feature tests/e2e/steps/a.ts docs/prd.md README.md .claude/skills/x/SKILL.md';
		const { calls } = run({ reviews: [review()], changed });
		expect(reviewedAgain(changed)).toBe(false);
		expect(calls.filter((call) => call.includes('/statuses/'))).toEqual([passed]);
	});
});

describe('gemini-review: Modell und Kommentar', () => {
	it('fragt Gemini 4 Neon über OpenRouter mit mittlerer Denkstufe', () => {
		const { dir, curl } = run();
		const request = JSON.parse(readFileSync(join(dir, 'request.json'), 'utf8'));
		expect(request.model).toBe('google/gemini-4-neon');
		expect(request.reasoning).toEqual({ effort: 'medium', exclude: true });
		expect(curl).toContain('https://openrouter.ai/api/v1/chat/completions');
	});

	it('nennt im Kommentar das Modell und die Kosten', () => {
		const body = readFileSync(join(run().dir, 'body.md'), 'utf8');
		expect(body).toContain('### Gemini review (google/gemini-4-neon, reasoning medium)');
		expect(body).toContain('Cost: 0.0081 USD (1200 prompt, 300 completion tokens).');
	});
});

// #1275: the outside reviewer compares the explanation (reviewer report, Type, Decisions, Risks) with the diff
describe('gemini-review: Erklärung gegen den Diff', () => {
	const request = (options?: Parameters<typeof run>[0]) =>
		JSON.parse(readFileSync(join(run(options).dir, 'request.json'), 'utf8'));

	it('gibt Gemini den Prüfbericht des Pull Requests mit', () => {
		expect(request().messages[1].content).toContain('## Reviewer report\nNeue Tabelle: mieter');
	});

	it('wartet auf den Prüfbericht, den «Pull request comments» erst nach CI schreibt', () => {
		expect(request({ reportCall: 3 }).messages[1].content).toContain('Neue Tabelle: mieter');
	});

	it('gibt Gemini keinen Prüfbericht eines früheren CI-Laufs mit', () => {
		const content = request({ reportAt: '2026-11-09T09:00:00Z' }).messages[1].content;
		expect(content).not.toContain('Neue Tabelle: mieter');
		expect(content).toContain('(no reviewer report)');
	});

	it('gibt Gemini die Abschnitte Type, Decisions und Risks des PR-Textes mit', () => {
		expect(request().messages[1].content).toContain('## Type\nfix\n## Decisions\nKeine\n## Risks\nKeine');
	});

	it('lässt Gemini Änderungen melden, die die Erklärung nicht nennt', () => {
		expect(request().messages[0].content).toMatch(/changes? (that )?the explanation does not name/);
	});
});
