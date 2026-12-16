// Fails when a `TODO(fachlich prüfen, #n)` marker names an issue that is closed, missing or a pull request, when a
// pull request closes an issue (`Fixes #n`) that a marker still names (CLAUDE.md, "Open work"), and when it closes an
// issue and changes what the app does without changing a scenario (CLAUDE.md, "Workflow" step 1), and when an open issue
// waits for a decision («Proposed (confirm before starting)») without the label `needs-decision` (skill `issue-work`), and when
// it changes a scenario that is not @wip on the base branch, or a step definition such a scenario uses (#1270), without
// `Spec change approved: #n` (CLAUDE.md, Workflow 1).
// It also fails when it changes a gate file (a check, its config or the rules) without `Gate change approved: #n`, and
// when it lowers a coverage floor, approved or not (#1269), and when it changes what a fach-reviewer or daten-pruefer reviews
// without that reviewer's report in its reports comment or `No <reviewer>: <reason>` in its text (#1598), and when a
// finding of a reviewer or of the outside review has no status «fixed in <commit>», «rejected: <reason>» or «#<issue>» (#1607).
// CI runs the target branch's copy, so a pull request cannot switch it off.
// CI runs it with GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER, PR_BODY and BASE_REF; locally: GITHUB_TOKEN=… node tools/open-work/check-issues.mjs
// With PR_NUMBER and a token the text comes from the API: the event's PR_BODY is the text from when the run started.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { posix } from 'node:path';

const repo = process.env.GITHUB_REPOSITORY ?? 'rudini/Dwello';
const api = process.env.GITHUB_API_URL ?? 'https://api.github.com';
const scenarioLine = /^\s*(?:Szenario|Szenariogrundriss|Beispiel):\s*(.*)/;
const dirs = ['src', 'backend/src', 'backend/migrations', 'backend/demo', 'tests'];

const grep = () => {
	try {
		return execFileSync('git', ['grep', '-n', '-E', 'TODO\\(fachlich prüfen, #[0-9]+', '--', ...dirs], { encoding: 'utf8' });
	} catch (error) {
		if (error.status === 1) return ''; // no marker names an issue
		throw error;
	}
};

const refs = new Map();
for (const line of grep().split('\n').filter(Boolean)) {
	const place = line.split(':').slice(0, 2).join(':');
	for (const [, list] of line.matchAll(/TODO\(fachlich prüfen((?:, #\d+)+)\)/g)) {
		for (const [, n] of list.matchAll(/#(\d+)/g)) refs.set(n, [...(refs.get(n) ?? []), place]);
	}
}

const get = async (path) => {
	const response = await fetch(`${api}/repos/${repo}/${path}`, {
		headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' }
	});
	if (response.status === 401 || response.status === 403) {
		console.error(`Cannot read issues of ${repo} (HTTP ${response.status}): check GITHUB_TOKEN`);
		process.exit(1);
	}
	return response;
};
/** The pull request as it is now; an unreadable one stops the run, as it would switch its checks off */
async function pullOf(number) {
	const response = await get(`pulls/${number}`);
	if (!response.ok) {
		console.error(`Cannot read pull request #${number} (HTTP ${response.status})`);
		process.exit(1);
	}
	return response.json();
}
const pull =
	process.env.PR_NUMBER && process.env.GITHUB_TOKEN ? await pullOf(process.env.PR_NUMBER) : { body: process.env.PR_BODY };
const prBody = pull.body ?? '';

const failures = [];
const closing = [...prBody.matchAll(/\b(?:fix(?:es|ed)?|close[sd]?|resolve[sd]?)\s+#(\d+)/gi)];
for (const [, n] of closing) {
	if (refs.has(n)) failures.push(`This pull request closes #${n}, but markers still name it: ${refs.get(n).join(', ')}`);
}

// The text says what the change is, what was decided and what may break (#1271); Dependabot's pull requests are exempt.
// A pull request from a fork closes a ready issue with one type label, and its «Type» names that label.
const typeLabel = /^(domain|product|bug|nfr:(security|reliability|performance|usability|maintainability|portability|compatibility))$/;
if (pull.user && pull.user.login !== 'dependabot[bot]') {
	const sections = Object.fromEntries(
		withoutHints(prBody) // hints first, so a heading inside a comment is no section
			.split(/^##[ \t]+/m)
			.slice(1)
			.map((part) => [part.split('\n')[0].trim(), part.slice(part.indexOf('\n') + 1).trim()])
	);
	for (const name of ['Type', 'Decisions', 'Risks']) {
		if (sections[name] === undefined) failures.push(`The pull request text lacks the section «${name}» (.github/pull_request_template.md)`);
		else if (!sections[name]) failures.push(`The section «${name}» of the pull request text is empty`);
	}
	// exactly one category, so prose that mentions one («not a bug») does not count as it
	const type = (sections.Type ?? '').replace(/`/g, '').trim();
	if (sections.Type && !typeLabel.test(type))
		failures.push('«Type» is exactly one of domain, product, bug or an nfr: category (ISO 25010), nothing else');
	if (pull.head?.repo?.full_name !== pull.base?.repo?.full_name) {
		if (!closing.length) failures.push('A pull request from a fork closes an issue (Closes #<n>) that is ready');
		for (const [, n] of closing) failures.push(...(await readiness(n, typeLabel.test(type) ? type : undefined)));
	}
}

// `No scenario: <reason>` in the pull request text where none applies, e.g. a refactoring without new behaviour
const base = process.env.BASE_REF;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const from = base && git('merge-base', `origin/${base}`, 'HEAD').trim();
const show = (rev, file) => (git('ls-tree', '--name-only', rev, file).trim() ? git('show', `${rev}:${file}`) : '');
if (base && closing.length && !/\bno scenario:/i.test(prBody)) {
	const changed = execFileSync('git', ['diff', '--name-only', `origin/${base}...HEAD`], { encoding: 'utf8' }).split('\n');
	const app = changed.some((file) => /^(src\/(routes|lib)|backend\/src)\//.test(file) && !/__tests__|\.test\.ts$/.test(file));
	if (app && !changed.some((file) => /^tests\/e2e\/features\/.+\.feature$/.test(file)))
		failures.push(
			`This pull request closes ${closing.map(([, n]) => `#${n}`).join(', ')} and changes the app, but no scenario in tests/e2e/features; add one, or say "No scenario: <reason>" in its text`
		);
}

// A scenario without @wip on the base branch is the specification: a pull request that changes or removes one of its
// lines, or tags it @wip, needs the product owner's approval, `Spec change approved: #n` (CLAUDE.md, Workflow 1)
const approvals = [...prBody.matchAll(/\bspec change approved:\s*#(\d+)/gi)].map(([, n]) => n);
const specChanges = [];
if (base) {
	for (const file of git('diff', '--name-only', '--no-renames', from, 'HEAD', '--', 'tests/e2e/features/').split('\n')) {
		if (!file.endsWith('.feature')) continue;
		const [before, after] = [show(from, file), show('HEAD', file)];
		const spec = scenarios(before);
		const changed = new Set();
		const hunks = git('diff', '-U0', from, 'HEAD', '--', file).matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? /gm);
		for (const [, start, count = '1', at, added = '1'] of hunks) {
			for (let line = +start; line < +start + +count; line++) changed.add(spec[line]);
			if (count === '0') changed.add(insertedInto(spec, before, +start, after.split('\n').slice(+at - 1, +at - 1 + +added)));
		}
		for (const { name, wip } of scenarios(show('HEAD', file)).filter(Boolean))
			if (wip) changed.add(spec.find((scenario) => scenario?.name === name));
		for (const scenario of changed) if (scenario && !scenario.wip) specChanges.push(`${file}:${scenario.line} «${scenario.name}»`);
	}
}
// a changed or removed step definition that a scenario without @wip on the base uses changes that scenario (#1270)
if (base)
	for (const file of git('diff', '--name-only', '--no-renames', from, 'HEAD', '--', 'tests/e2e/steps/').split('\n')) {
		if (!file.endsWith('.ts')) continue;
		for (const step of changedSteps(file)) {
			const users = specSteps().filter(({ texts }) => texts.some(step.matches));
			const named = [...new Set(users.map(({ file, scenario }) => `${file}:${scenario.line} «${scenario.name}»`))];
			if (named.length) specChanges.push(`${file}:${step.line} step «${step.pattern}», used by ${named.join(', ')},`);
		}
	}
if (!approvals.length)
	for (const place of specChanges)
		failures.push(
			`${place} changes the specification; fix the code, or ask the product owner and say "Spec change approved: #<issue>" in the pull request text`
		);

// A pull request may not loosen the checks that judge it: a changed gate file needs `Gate change approved: #n` (#1269)
const gateApprovals = [...prBody.matchAll(/\bgate change approved:\s*#(\d+)/gi)].map(([, n]) => n);
const gateFile =
	/^(\.github\/workflows\/|tools\/|\.claude\/(hooks|skills)\/)|(^|\/)CLAUDE\.md$|^(\.fallowrc\.json|deepcheck\.config\.json|\.(deepcheck|testcheck)-baseline\.json|vitest\.config\.ts|backend\/scripts\/coverage-check\.ts|backend\/bunfig\.toml)$/;
// an import path in tools/ that follows a moved function changes no check (#1411): each removed line has its added
// twin that differs only in the path after `from`, and the new path leads to a file the change added (the moved code)
const withoutPath = (line) => /^\s*import\s[^;'"]*\sfrom\s+['"][^'"]+['"];?\s*$/.test(line) && line.replace(/['"][^'"]+['"]/, "''");
const target = (line) => /['"]([^'"]+)['"]/.exec(line)[1];
const onlyImports = (file) => {
	if (!file.startsWith('tools/')) return false;
	const diff = git('diff', '-U0', '--no-renames', from, 'HEAD', '--', file).split('\n');
	const lines = diff.slice(diff.findIndex((line) => line.startsWith('@@'))); // the file header ends at the first hunk
	const side = (sign) => lines.filter((line) => line.startsWith(sign)).map((line) => withoutPath(line.slice(1)));
	const [removed, added] = [side('-'), side('+')];
	const newFiles = git('diff', '--name-only', '--no-renames', '--diff-filter=A', from, 'HEAD').split('\n');
	const moved = (line) => {
		const path = posix.join(posix.dirname(file), target(line));
		const files = [path, ...['ts', 'js', 'mjs', 'svelte'].map((ext) => `${path}.${ext}`), ...['ts', 'js', 'mjs'].map((ext) => `${path}/index.${ext}`)];
		return /^\.\.?\//.test(target(line)) && newFiles.some((f) => files.includes(f));
	};
	const targets = lines.filter((line) => line.startsWith('+'));
	return removed.length > 0 && removed.length === added.length && removed.every((line, i) => line && line === added[i]) && targets.every(moved);
};
const gateChanges = base
	? git('diff', '--name-only', '--no-renames', from, 'HEAD')
			.split('\n')
			.filter((file) => (gateFile.test(file) && !onlyImports(file)) || (/^(backend\/)?package\.json$/.test(file) && scriptsChanged(file)))
	: [];
// a lowered coverage floor stays red with approval too: a ratchet against the merge base, as tools/fitness/ratchet.json
const floorsOf = (rev, file) => {
	const text = show(rev, file);
	const [, list = ''] = /(?:thresholds:|MINIMUM =)\s*\{([^}]*)\}/.exec(text) ?? [];
	return Object.fromEntries(list.split(',').map((entry) => entry.split(':').map((part) => part.trim())));
};
// only a plain number counts, so a floor written as an expression (`60 - 1`, `60e-1`) fails closed
const number = (text) => (/^\d+(\.\d+)?$/.test(text ?? '') ? +text : NaN);
for (const file of gateChanges.filter((file) => /^(vitest\.config|backend\/scripts\/coverage-check)\.ts$/.test(file))) {
	const after = floorsOf('HEAD', file);
	for (const [key, value] of Object.entries(floorsOf(from, file)))
		if (key && !(number(after[key]) >= number(value)))
			failures.push(`${file} lowers the coverage floor ${key} from ${value} to ${after[key] ?? 'none'}`);
}
if (!gateApprovals.length)
	for (const file of gateChanges)
		failures.push(`${file} changes a check; ask the product owner and say "Gate change approved: #<issue>" in the pull request text`);

/** #1607, 6: the findings without a status: each row of a reviewer table (`| C-1 | … | Minor |`) in the author's comments
 * and each finding of the outside review (`- **Low**, …`, counted G-1, G-2 … over its reviews) needs, in a line
 * `Status: <IDs> <status>; …` of the author, «fixed in <commit>», «rejected: <reason>» or an issue «#<n>» */
const FINDING_ROW = /^\|\s*([A-Z]-\d+)\s*\|(?:[^|\n]*\|)*?\s*(?:Blocker|Major|Minor)\s*\|/gm;
const OUTSIDE_FINDING = /^- \*\*(?:High|Medium|Low)\*\*/gm;
const SETTLED = /fixed in [0-9a-f]{7,40}|rejected:\s*\S|#\d+/;
const findingIds = (reports, outside) => [
	...reports.flatMap((text) => [...text.matchAll(FINDING_ROW)].map(([, id]) => id)),
	...outside.flatMap((body) => body.match(OUTSIDE_FINDING) ?? []).map((_, i) => `G-${i + 1}`)
];
const statusEntries = (reports) => reports.flatMap((text) => [...text.matchAll(/^Status:(.*)$/gm)].flatMap(([, line]) => line.split(';')));
/** The IDs an entry names before its status (not those of its reason), «V-2 to V-6» as V-2 … V-6 */
const idsOf = (entry) => {
	const named = entry.split(/fixed in|rejected|→|#\d/)[0];
	return [
		...[...named.matchAll(/\b[A-Z]-\d+\b/g)].map(([id]) => id),
		...[...named.matchAll(/\b([A-Z])-(\d+) to \1-(\d+)\b/g)].flatMap(([, x, from, to]) => Array.from({ length: to - from + 1 }, (_, i) => `${x}-${+from + i}`))
	];
};
function unsettled(reports, outside) {
	const settled = new Set(statusEntries(reports).filter((entry) => SETTLED.test(entry)).flatMap(idsOf));
	return [...new Set(findingIds(reports, outside))]
		.filter((id) => !settled.has(id))
		.map((id) => `The finding ${id} has no status «fixed in <commit>», «rejected: <reason>» or «#<issue>» in a line "Status: …" of the reports comment (skill slice-review, 5)`);
}

// What a fach-reviewer, a daten-pruefer and a security-reviewer review (CLAUDE.md, Workflow 1 and 5; #1598, #1612), in this one place; tests are no logic
const reviewed = {
	'fach-reviewer': {
		files: /^(UBIQUITOUS_LANGUAGE\.md|backend\/src\/config\/llm\.ts|backend\/src\/services\/llm\.service\.ts|src\/routes\/(privacy|terms)\/.+)$/,
		report: /^## Reports: fach-reviewer(?![\w-])/m
	},
	'daten-pruefer': {
		files: /^(backend\/src\/services\/(payment-[^/]+|advance-payment\.service|counting-statements|pdf-[^/]+|pdf\.service|qr-bill\.service)\.ts|src\/routes\/statements\/.+|src\/lib\/server\/statement\.ts)$/,
		report: /^## Reports: daten-pruefer(?![\w-])/m
	},
	// sign-in, roles, an endpoint, an input or upload, the KI prompt, what data leaves the server (CLAUDE.md, Workflow 5; #1612)
	'security-reviewer': {
		files: /^(backend\/src\/(routes|middleware)\/.+|backend\/src\/config\/llm\.ts|backend\/src\/services\/llm\.service\.ts|backend\/src\/services\/(ki-.+|access-key\.service)\.ts|backend\/src\/updater\/.+|src\/lib\/server\/.+|src\/hooks\.server\.ts|src\/routes\/(auth|api|mcp)\/.+|src\/routes\/(.+\/)?\+(page\.server|server)\.ts)$/,
		report: /^## Reports: security-reviewer(?![\w-])/m
	}
};
const review = { 'fach-reviewer': [], 'daten-pruefer': [], 'security-reviewer': [] };
if (base && process.env.PR_NUMBER) {
	for (const file of git('diff', '--name-only', '--no-renames', from, 'HEAD').split('\n').filter(Boolean)) {
		if (/(^|\/)__tests__\/|\.test\.ts$/.test(file)) continue;
		for (const [reviewer, { files }] of Object.entries(reviewed)) if (files.test(file)) review[reviewer].push(file);
		// an added or changed text, not a removed one
		if (/^messages\/[^/]+\.json$/.test(file)) {
			const [before, after] = [from, 'HEAD'].map((rev) => JSON.parse(show(rev, file) || '{}'));
			const keys = Object.keys(after).filter((key) => JSON.stringify(after[key]) !== JSON.stringify(before[key]));
			if (keys.length) review['fach-reviewer'].push(`${file}: ${keys.join(', ')}`);
		}
	}
}
const due = Object.entries(review).filter(([reviewer, files]) => files.length && !new RegExp(`\\bno ${reviewer}:[ \\t]*\\S`, 'i').test(withoutHints(prBody)));
/** Every page of a list of the pull request (`issues/<n>/comments`, `pulls/<n>/reviews`) */
async function listOf(path) {
	const items = [];
	for (let page = 1; ; page++) {
		const response = await get(`${path}?per_page=100&page=${page}`);
		if (!response.ok) {
			failures.push(`Cannot read ${path} of pull request #${process.env.PR_NUMBER} (HTTP ${response.status})`);
			return items;
		}
		const list = await response.json();
		if (!list.length) return items;
		items.push(...list);
	}
}
if (process.env.PR_NUMBER && process.env.GITHUB_TOKEN) {
	// the reports comment of the pull request's author (skill slice-review, 5), on any commit
	const reports = (await listOf(`issues/${process.env.PR_NUMBER}/comments`)).filter((comment) => comment.user?.login === pull.user?.login).map((comment) => comment.body ?? '');
	const outside = (await listOf(`pulls/${process.env.PR_NUMBER}/reviews`)).map((r) => r.body ?? '').filter((body) => body.includes('<!-- gemini-review -->'));
	failures.push(...unsettled(reports, outside));
	for (const [reviewer, files] of due)
		if (!reports.some((text) => reviewed[reviewer].report.test(text)))
			failures.push(
				`This pull request changes what a ${reviewer} reviews (${files.join('; ')}), but its reports comment holds no report of one; add a section "## Reports: ${reviewer} …" (skill slice-review), or say "No ${reviewer}: <reason>" in its text`
			);
}

if (!process.env.GITHUB_TOKEN) {
	console.log(`Skipped the issue lookup: GITHUB_TOKEN is not set (CI sets it); ${refs.size} issues named by markers`);
} else {
	for (const [n, places] of refs) {
		const response = await get(`issues/${n}`);
		const issue = response.ok ? await response.json() : null;
		const state = !issue ? `missing (HTTP ${response.status})` : issue.pull_request ? 'a pull request' : issue.state;
		if (state !== 'open') failures.push(`#${n} is ${state}; remove or repoint these markers: ${places.join(', ')}`);
	}
	// an approval is an issue whose «Decided (product owner)» holds the change (skill `issue-work`)
	const MAINTAINERS = ['OWNER', 'MEMBER', 'COLLABORATOR'];
	const asked = [
		...(specChanges.length ? approvals : []).map((n) => [n, 'specification']),
		...(gateChanges.length ? gateApprovals : []).map((n) => [n, 'gate'])
	];
	for (const [n, kind] of asked) {
		const response = await get(`issues/${n}`);
		const issue = response.ok ? await response.json() : null;
		const why = !issue
			? `it is missing (HTTP ${response.status})`
			: issue.pull_request
				? 'it is a pull request'
				: issue.state_reason === 'not_planned'
					? 'it is closed as not planned'
					: issue.labels?.some((label) => label.name === 'needs-decision')
						? 'it is still labelled needs-decision'
						: // #1698: the product owner's decision: someone without write access cannot approve
							!MAINTAINERS.includes(issue.author_association)
							? 'it was not opened by the owner, a member or a collaborator'
							: '';
		if (why) failures.push(`#${n} does not approve a ${kind} change: ${why}`);
	}
	for (let page = 1; ; page++) {
		const response = await get(`issues?state=open&per_page=100&page=${page}`);
		if (!response.ok) {
			failures.push(`Cannot list open issues (HTTP ${response.status})`);
			break;
		}
		const issues = await response.json();
		if (!issues.length) break;
		for (const issue of issues) {
			const deciding = issue.labels.some((label) => label.name === 'needs-decision');
			if (!issue.pull_request && !deciding && /^#+ *Proposed \(confirm before starting\)/m.test(issue.body ?? ''))
				failures.push(`#${issue.number} has "Proposed (confirm before starting)" but not the label needs-decision`);
		}
	}
}

/**
 * The scenario that lines inserted after line `after` of the base text change: the lines before a new scenario belong
 * to the one above (rows under «Beispiele:» and a new «Beispiele:» block are free), tag lines at the end to the one below
 */
function insertedInto(spec, text, after, inserted) {
	const first = inserted.findIndex((line) => scenarioLine.test(line));
	const lead = first < 0 ? inserted : inserted.slice(0, first);
	const content = (line) => !/^\s*(?:#.*|@.*)?$/.test(line);
	const body = lead.filter(content);
	if (body.length && !examplesOnly(['', ...text.split('\n')], after, body)) return spec[after];
	const tail = lead.slice(lead.findLastIndex(content) + 1);
	if (first < 0 && tail.some((line) => /^\s*@/.test(line))) return spec[after + 1];
}

/** Whether `body`, inserted after line `after`, is only rows of a «Beispiele:» table, or a new such table */
function examplesOnly(lines, after, body) {
	let row = after;
	while (/^\s*\|/.test(lines[row])) row--;
	const [heading, ...rows] = /^\s*Beispiele:/.test(body[0]) ? body : [lines[row], ...body];
	return /^\s*Beispiele:/.test(heading) && rows.every((line) => /^\s*\|/.test(line));
}

/** A section's text without the template's HTML hints, removed until none is left, so a nested one goes too */
function withoutHints(text) {
	let before;
	do {
		before = text;
		text = text.replace(/<!--[^]*?-->/g, '');
	} while (text !== before);
	return text;
}

/** Why issue `n` is no ready issue for a pull request from a fork whose «Type» is `type` (#1271) */
async function readiness(n, type) {
	const response = await get(`issues/${n}`);
	if (!response.ok) return [`#${n} is not ready: it is missing (HTTP ${response.status})`];
	const issue = await response.json();
	const names = (issue.labels ?? []).map((label) => label.name);
	const types = names.filter((name) => typeLabel.test(name));
	if (issue.pull_request) return [`#${n} is not ready: it is a pull request`];
	if (issue.state !== 'open') return [`#${n} is not ready: it is ${issue.state}`];
	if (names.includes('needs-decision')) return [`#${n} is not ready: it is labelled needs-decision`];
	if (types.length !== 1) return [`#${n} is not ready: it has ${types.length} type labels, not one`];
	return !type || type === types[0] ? [] : [`«Type» says ${type}, but #${n} is labelled ${types[0]}`];
}

/** Whether a package manifest runs its checks differently: its `scripts` changed, or it cannot be read (fails closed) */
function scriptsChanged(file) {
	try {
		const [before, after] = [from, 'HEAD'].map((rev) => JSON.stringify(JSON.parse(show(rev, file) || '{}').scripts));
		return before !== after;
	} catch {
		return true;
	}
}

/** The step definitions of a step file on the base that the pull request changes or removes, each with its matcher */
function changedSteps(file) {
	const lines = ['', ...show(from, file).split('\n')];
	const defs = [];
	lines.forEach((line, i) => {
		const [, indent] = /^(\s*)(?:Given|When|Then)\(/.exec(line) ?? [];
		if (indent === undefined) return;
		// an indented one is the body of a loop over its patterns: the definition starts at the loop, as far back as the
		// statement before it
		let start = i;
		while (indent && start > 1 && !/^for\b/.test(lines[start]) && !/^\S.*;\s*$/.test(lines[start - 1])) start--;
		defs.push({ line: start, call: i, end: endOf(lines, i, indent) });
	});
	const touched = new Set();
	for (const [, start, count = '1'] of git('diff', '-U0', from, 'HEAD', '--', file).matchAll(/^@@ -(\d+)(?:,(\d+))? /gm)) {
		// an insertion lies after line `start`: it changes the definition it falls inside of
		const [first, last] = count === '0' ? [+start + 0.5, +start + 0.5] : [+start, +start + +count - 1];
		for (const def of defs) if (def.line <= last && first <= def.end) touched.add(def);
	}
	return [...touched].map((def) => ({
		...def,
		...matcher(lines.slice(def.line, def.call).join('\n'), lines.slice(def.call, def.end + 1).join('\n'))
	}));
}

/** The last line of the step definition called at line `start`: its own line for a one-liner, else the closing one */
function endOf(lines, start, indent) {
	if (/\);\s*$/.test(lines[start])) return start;
	let end = start + 1;
	while (end < lines.length - 1 && !lines[end].startsWith(`${indent})`) && !lines[end].startsWith(`${indent}}`)) end++;
	return end;
}

/**
 * The patterns of a step definition, Cucumber or regular expressions, and whether a step text matches one: the literal it
 * is called with, else the strings of the loop around it; a pattern it cannot read matches every step (fails closed)
 */
function matcher(loop, call) {
	const literal = /^\s*(?:Given|When|Then)\(\s*('(?:[^'\\]|\\.)*'|\/(?:[^/\\\n]|\\.)+\/[a-z]*)/.exec(call)?.[1];
	const literals = literal ? [literal] : (loop.match(/'(?:[^'\\]|\\.)*'/g) ?? []);
	const tests = literals.map(test);
	return {
		pattern: literals.map((text) => (text.startsWith('/') ? text : text.slice(1, -1))).join(' | ') || call.split('\n')[0].trim(),
		matches: (text) => !tests.length || tests.some((matches) => matches(text))
	};
}

/** Whether a step text matches one pattern literal */
function test(literal) {
	if (literal.startsWith('/')) {
		const regex = new RegExp(literal.slice(1, literal.lastIndexOf('/')), literal.slice(literal.lastIndexOf('/') + 1));
		return (text) => regex.test(text);
	}
	const { CucumberExpression, ParameterTypeRegistry } = cucumber();
	try {
		const expression = new CucumberExpression(literal.slice(1, -1).replace(/\\(.)/g, '$1'), new ParameterTypeRegistry());
		return (text) => expression.match(text) !== null;
	} catch {
		return () => true; // a parameter type this check does not know: fails closed
	}
}

/** The Cucumber expressions of the repository: CI runs this script from outside it, so it is looked up from both places */
function cucumber() {
	for (const from of [import.meta.url, `${process.cwd()}/`]) {
		try {
			return createRequire(from)('@cucumber/cucumber-expressions');
		} catch {
			// not installed next to this copy of the script
		}
	}
	throw new Error('Cannot load @cucumber/cucumber-expressions: run bun install');
}

/** Every step of a scenario without @wip on the base, with its feature file and scenario (read once) */
function specSteps() {
	specSteps.all ??= git('ls-tree', '-r', '--name-only', from, 'tests/e2e/features/')
		.split('\n')
		.filter((file) => file.endsWith('.feature'))
		.flatMap((file) => {
			const lines = show(from, file).split('\n');
			const owner = scenarios(lines.join('\n'));
			const rows = examples(lines, owner);
			return lines.flatMap((line, i) => {
				const [, step] = /^\s*(?:Angenommen|Gegeben seien?|Wenn|Dann|Und|Aber|\*)\s+(.*?)\s*$/.exec(line) ?? [];
				const scenario = owner[i + 1];
				if (!step || scenario.wip) return [];
				// an outline's step reads as it runs, once per row of its «Beispiele:»
				const texts = (rows.get(scenario) ?? [{}]).map((row) => step.replace(/<([^>]+)>/g, (all, name) => row[name] ?? all));
				return [{ file, texts, scenario }];
			});
		});
	return specSteps.all;
}

/** The rows of each outline's «Beispiele:» tables, as objects keyed by the header of their table */
function examples(lines, owner) {
	const rows = new Map();
	let header = null; // null outside a table, [] right after «Beispiele:»
	lines.forEach((line, i) => {
		const cells = /^\s*\|(.*)\|\s*$/.exec(line)?.[1].split('|').map((cell) => cell.trim());
		if (/^\s*Beispiele:/.test(line)) header = [];
		else if (!cells) header = /^\s*(#.*)?$/.test(line) ? header : null;
		else if (header?.length === 0) header = cells;
		else if (header) {
			const scenario = owner[i + 1];
			rows.set(scenario, [...(rows.get(scenario) ?? []), Object.fromEntries(header.map((name, n) => [name, cells[n]]))]);
		}
	});
	return rows;
}

/** The scenario each line of a feature file belongs to (index = line number); the header and Background count for all */
function scenarios(text) {
	const lines = ['', ...text.split('\n')];
	const fileWip = /@wip\b/.test(text.split(/^\s*Funktionalität:/m)[0]);
	const header = { line: 1, name: 'Funktionalität und Grundlage', wip: fileWip };
	const owner = [];
	let current = header;
	lines.forEach((line, i) => {
		const keyword = scenarioLine.exec(line);
		if (keyword) {
			let first = i;
			while (/^\s*@/.test(lines[first - 1] ?? '')) first--;
			current = { line: i, name: keyword[1].trim(), wip: fileWip || /@wip\b/.test(lines.slice(first, i).join(' ')) };
			owner.fill(current, first, i);
		}
		owner[i] = current;
	});
	header.wip = owner.every((scenario) => scenario.wip || scenario === header);
	return owner;
}

if (failures.length) {
	console.error(failures.join('\n'));
	process.exit(1);
}
console.log(`${refs.size} issues named by markers${process.env.GITHUB_TOKEN ? ', all open' : ''}`);
