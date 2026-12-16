// The pull request's part of a security review (#1705, decided by the product owner): the repository is public, so the
// comment names each finding by title, severity, confidence and place only; attacker, path, missing control and fix
// stay in the full report in the scratchpad (review-report-full.md).
//   node short-comment.mjs <review-result.json> <review-comment.md>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** @typedef {{ title: string, severity: string, confidence: string, file: string, line?: number, blocking?: boolean }} Finding */

/**
 * The short comment of a gate result (review-result.json of the skill's gate)
 * @param {{ findings?: Finding[], threat_model_updates?: string[], notes?: string }} result
 */
export function shortComment(result) {
	const findings = result.findings ?? [];
	const blocking = findings.filter((/** @type {Finding} */ finding) => finding.blocking).length;
	const verdict = !findings.length
		? 'no findings'
		: blocking
			? `${blocking} blocking finding${blocking > 1 ? 's' : ''}`
			: 'no blocking findings';
	const rows = findings.map(
		(/** @type {Finding} */ f, /** @type {number} */ i) => `| S-${i + 1} | ${f.severity} | ${f.confidence} | \`${f.file}${f.line ? `:${f.line}` : ''}\` | ${f.title.replaceAll('|', '\\|')} |`
	);
	return [
		`### Security review of this change: ${verdict}`,
		'',
		...(rows.length ? ['| ID | Severity | Confidence | Place | Finding |', '|---|---|---|---|---|', ...rows, ''] : []),
		'Short form (#1705): the full report stays with the author.',
		''
	].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const [input, output] = process.argv.slice(2);
	writeFileSync(output, shortComment(JSON.parse(readFileSync(input, 'utf8'))));
}
