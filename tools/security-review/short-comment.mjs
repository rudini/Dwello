// The pull request's part of a security review (#1705, decided by the product owner): the repository is public, so the
// comment names each finding by title, severity, confidence and place only; attacker, path, missing control and fix
// stay in the full report in the scratchpad (review-report-full.md).
//   node short-comment.mjs <out-dir>   reads review-result.json there, writes review-comment.md
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @typedef {{ title: string, severity: string, confidence: string, file: string, line?: number, blocking?: boolean }} Finding */

/**
 * The short comment of a gate result (review-result.json of the skill's gate)
 * @param {{ findings?: Finding[], threat_model_updates?: string[], notes?: string, summary?: { coverage?: { complete?: boolean } } }} result
 */
export function shortComment(result) {
	const findings = result.findings ?? [];
	const blocking = findings.filter((/** @type {Finding} */ finding) => finding.blocking).length;
	// a review of part of the change is never read as a review (code review 1705 C-1)
	const incomplete = result.summary?.coverage?.complete === false ? 'review incomplete, run it again; ' : '';
	const verdict = !findings.length
		? 'no findings'
		: blocking
			? `${blocking} blocking finding${blocking > 1 ? 's' : ''}`
			: 'no blocking findings';
	const rows = findings.map(
		(/** @type {Finding} */ f, /** @type {number} */ i) => `| S-${i + 1} | ${f.severity} | ${f.confidence} | \`${f.file}${f.line ? `:${f.line}` : ''}\` | ${f.title.replaceAll('|', '\\|')} |`
	);
	return [
		`### Security review of this change: ${incomplete}${verdict}`,
		'',
		...(rows.length ? ['| ID | Severity | Confidence | Place | Finding |', '|---|---|---|---|---|', ...rows, ''] : []),
		'Short form (#1705): the full report stays with the author.',
		''
	].join('\n');
}

const NOT_COMPLETED = '### Security review of this change: not completed\n\nThe review did not run; run it again. Do not read this as a pass.\n';

/**
 * Writes the short comment of the gate's result in `out`. The gate's exit `status` decides first (outside review 1706
 * G-1): 2, or a result without a list of findings, is a review that did not run; 4 one of part of the change.
 * @param {string} out
 * @param {number} [status]
 */
export function writeShortComment(out, status = 0) {
	let comment = NOT_COMPLETED;
	try {
		const result = JSON.parse(readFileSync(join(out, 'review-result.json'), 'utf8'));
		if (status !== 2 && Array.isArray(result?.findings))
			comment = shortComment(status === 4 ? { ...result, summary: { coverage: { complete: false } } } : result);
	} catch {
		// no result, or a broken one: not completed
	}
	writeFileSync(join(out, 'review-comment.md'), comment);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeShortComment(process.argv[2], Number(process.argv[3] ?? 0));
