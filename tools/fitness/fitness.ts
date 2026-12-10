// Architecture fitness functions (phase 2a, docs/architecture/fitness-functions.md): measures the scenarios of
// docs/architecture/utility-tree.md with the phase 0 scripts and fails when a value gets worse than ratchet.json.
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ANCHORED_RE, ARCH_LAYERS, ROOT, STATUS_CMP, changedFiles, classify, git, median, quantile, tablesOf } from '../arch-baseline/lib';
import { LIMITS, analyze, type Input, type Kpi } from '../arch-baseline/structure';

type Spread = { median: number; p90: number; max: number };
type Exception = { reason: string; scenario: string };

export type Measured = {
	fieldSpread: Spread;
	bffDecisions: { path: string; line: string }[];
	/** The same heuristic over the frontend (#815): `src/lib` outside `server/`, and components */
	frontendDecisions?: { path: string; line: string }[];
	literalSets: { values: string; files: number }[];
	entityMirrors: { table: string; path: string }[];
	moduleCycles: string[];
	boundaryImports: string[];
	/** XS of the structure report: production files and code modules over its limits (functions: fallow, tangles: module-cycle) */
	fat?: { files: { path: string; lines: number }[]; modules: { module: string; files: number; ce: number }[] };
	/** Stable Dependencies Principle: module dependencies whose target's instability I is more than LIMITS.unstable.gap higher */
	unstable?: { from: string; to: string; gap: number }[];
};

type Fat = { files: Record<string, number>; modules: Record<string, { files: number; ce: number }>; roots: { module: string; reason: string }[] };

export type Ratchet = {
	fieldSpread: Spread;
	/** #922 (P2): database queries of one call per list and overview route on the dataset of p2-benchmark.ts */
	routeQueries?: Record<string, number>;
	/** Technical checks the BFF may make (UUID, ISO date of a query parameter, JWT duration); not shrink-only */
	technical: { path: string; line: string; reason: string }[];
	/** #815: display and format checks the frontend may make (a branch on the status value alone, a date format); not shrink-only */
	display?: { path: string; line: string; reason: string }[];
	/** #815: frontend pre-checks; each names the code the backend refuses the same input with and the test that shows it */
	preChecks?: { path: string; line: string; code: string; test: string }[];
	exceptions: {
		bffDecisions: ({ path: string; line: string } & Exception)[];
		/** Date derivations in the BFF found by the check of #788 part 0; shrink with #788 */
		bffDates?: ({ path: string; line: string } & Exception)[];
		/** Frontend derivations found when #815 extended the check; shrink with #815 */
		frontendDecisions?: ({ path: string; line: string } & Exception)[];
		literalSets: ({ values: string; files: number } & Exception)[];
		entityMirrors: ({ table: string; paths: string[] } & Exception)[];
		moduleCycles: ({ modules: string } & Exception)[];
		/** Module dependencies against stability found when the check came; shrink with the code */
		unstableDependencies?: ({ from: string; to: string } & Exception)[];
		/** #1272: new files allowed below the green maintainability of LIMITS */
		newFiles?: ({ path: string } & Exception)[];
	};
	prSizeWarn: { files: number; modules: number; layers: number };
	coChangeWarn: number;
	/** Fat files and modules allowed at their size; roots (a composition root that imports every route) may grow */
	fat?: Fat;
};

/** hint: reported in the job summary, not red (#1396) */
export type Finding = { check: string; message: string; hint?: true };

const readRepoFile = (path: string) => {
	try {
		return readFileSync(join(ROOT, path), 'utf8');
	} catch {
		return undefined;
	}
};

/** #815: the frontend's derivations no list covers, and pre-checks whose backend test does not show their code */
function frontendFindings(m: Measured, r: Ratchet, read: (path: string) => string | undefined): Finding[] {
	const findings: Finding[] = [];
	const frontendAllowed = [...(r.display ?? []), ...(r.preChecks ?? []), ...(r.exceptions.frontendDecisions ?? [])];
	for (const d of unlisted(m.frontendDecisions ?? [], frontendAllowed, (d) => `${d.path}\t${d.line}`))
		findings.push({
			check: 'frontend-decision',
			message: `Ä4/AP2 «Fachregeln entscheidet nur das Backend»: ${d.path}: \`${d.line}\` compares a status value, checks input with an anchored regex or derives something from today's date in the frontend. Fix: let the backend decide (a response field, or a refusal with a code shown with backendMessage()). A branch on the status value alone or a format check goes into \`display\` of tools/fitness/ratchet.json with its reason; a pre-check into \`preChecks\` with the code the backend refuses the same input with and the backend test that shows it (#815).`
		});
	for (const p of r.preChecks ?? [])
		if (!read(p.test)?.includes(p.code))
			findings.push({
				check: 'pre-check',
				message: `Ä4/AP2: the pre-check ${p.path}: \`${p.line}\` names ${p.code} and ${p.test}, but that test does not show the backend refusing with ${p.code}. Fix: name the backend test that refuses the same input with this code, or add one; without it the check belongs to the backend alone (#815).`
			});
	return findings;
}

export function judge(m: Measured, r: Ratchet, read: (path: string) => string | undefined = readRepoFile): Finding[] {
	const findings: Finding[] = [];
	for (const k of ['median', 'p90', 'max'] as const)
		if (m.fieldSpread[k] > r.fieldSpread[k])
			findings.push({
				check: 'field-spread',
				message: `Ä1/AP1 «Eine Form hat eine Quelle»: field spread ${k} ${m.fieldSpread[k]} > ratchet ${r.fieldSpread[k]} (frontend and BFF files that declare a schema field by hand, #910). Fix: derive the shape from the backend's API type or reuse the area's mapper in src/lib/server instead of declaring the field again.`
			});
	const allowed = [...r.technical, ...r.exceptions.bffDecisions, ...(r.exceptions.bffDates ?? [])];
	for (const d of unlisted(m.bffDecisions, allowed, (d) => `${d.path}\t${d.line}`))
		findings.push({
			check: 'bff-decision',
			message: `Ä4/AP2 «Fachregeln entscheidet nur das Backend»: ${d.path}: \`${d.line}\` compares a status value, checks input with an anchored regex or derives something from today's date in the BFF. Fix: let the backend decide (a field or a coded error, shown with backendMessage()); a purely technical check (UUID, ISO date of a query parameter) goes into \`technical\` of tools/fitness/ratchet.json with its reason.`
		});
	findings.push(...frontendFindings(m, r, read));
	for (const s of m.literalSets) {
		const listed = r.exceptions.literalSets.find((l) => l.values === s.values);
		if (!listed || s.files > listed.files)
			findings.push({
				check: 'literal-set',
				message: `Ä1/AP1 «Eine Form hat eine Quelle»: the value list ${s.values} is declared in ${s.files} files across layers (allowed: ${listed?.files ?? 0}). Fix: declare it once in the backend's API type and take it from there, or import the one existing declaration of its layer.`
			});
	}
	const mirrored = r.exceptions.entityMirrors.flatMap((e) => e.paths.map((path) => ({ table: e.table, path })));
	for (const e of unlisted(m.entityMirrors, mirrored, (x) => `${x.table}\t${x.path}`))
		findings.push({
			check: 'entity-mirror',
			message: `Ä1/AP1 «Eine Form hat eine Quelle»: ${e.path} declares most fields of the table ${e.table} by hand. Fix: use the area's mapper in src/lib/server (one mapper per response) or derive the type from the backend's API type.`
		});
	for (const c of unlisted(m.moduleCycles, r.exceptions.moduleCycles, (x) => (typeof x === 'string' ? x : x.modules)))
		findings.push({
			check: 'module-cycle',
			message: `Ä1 «Änderung an einem Ort»: the modules ${c} import each other, so a change in one can force a change in the other. Fix: move what both need into one of them or into a module both import.`
		});
	findings.push(...fatFindings(m, r), ...unstableFindings(m, r));
	for (const b of m.boundaryImports)
		findings.push({
			check: 'boundary-import',
			message: b.includes('backend/')
				? `AP1/Architecture (BFF): ${b} imports code across the HTTP boundary between src/ and backend/ at runtime. Fix: call the backend over HTTP (the BFF via fetch and src/lib/server/api-proxy.ts); only \`import type\` of the backend's API types may cross.`
				: `AP1/Architecture (BFF): ${b} imports against the layer direction (components may not import the BFF, the shared types not the frontend; #857), \`import type\` included. Fix: take page data from \`./$types\` (PageData) and move a shared type to src/lib/types.ts or the backend's API module.`
		});
	return findings;
}

/** Stable Dependencies Principle: no new dependency on a module that changes more easily (#1055 lists today's) */
function unstableFindings(m: Measured, r: Ratchet): Finding[] {
	return unlisted(m.unstable ?? [], r.exceptions.unstableDependencies ?? [], (x) => `${x.from} ${x.to}`).map((u) => ({
		check: 'unstable-dependency',
		message: `Ä1 «Änderung an einem Ort», Stable Dependencies Principle: ${u.from} uses ${u.to}, whose instability I is ${u.gap} higher, so a module others rely on depends on one that changes more easily. Fix: move what ${u.from} needs from ${u.to} into a module both can use (often a small one with the shared type or rule), or let ${u.to}'s caller pass it in. When the import itself is old, a new dependency on ${u.from} (more users, so lower I) can have caused it; the structure report shows Ca and I.`
	}));
}

/** XS (structure report, after Structure101): no new fat file or module, a listed one does not grow */
function fatFindings(m: Measured, r: Ratchet): Finding[] {
	return m.fat && r.fat ? [...fatFileFindings(m.fat.files, r.fat), ...fatModuleFindings(m.fat.modules, r.fat)] : [];
}

function fatFileFindings(measured: NonNullable<Measured['fat']>['files'], { files }: Fat): Finding[] {
	return measured
		.map((f) => ({ ...f, allowed: Math.max(LIMITS.fatFile, files[f.path] ?? 0) }))
		.filter((f) => f.lines > f.allowed)
		.map((f) => ({
			check: 'fat-file',
			message: `Ä1 «Änderung an einem Ort», XS: ${f.path} has ${f.lines} lines (allowed ${f.allowed}). Fix: move a part with its own concern into a file of its own; the structure report (bun run structure:report) shows the module's files.`
		}));
}

function fatModuleFindings(measured: NonNullable<Measured['fat']>['modules'], { modules, roots }: Fat): Finding[] {
	return measured
		.filter((x) => !roots.some((root) => root.module === x.module))
		.map((x) => ({ ...x, maxFiles: Math.max(LIMITS.fatModule.files, modules[x.module]?.files ?? 0), maxCe: Math.max(LIMITS.fatModule.ce, modules[x.module]?.ce ?? 0) }))
		.filter((x) => x.files > x.maxFiles || x.ce > x.maxCe)
		.map((x) => ({
			check: 'fat-module',
			message: `Ä1 «Änderung an einem Ort», XS: the module ${x.module} has ${x.files} files and ${x.ce} module dependencies (allowed ${x.maxFiles} and ${x.maxCe}). Fix: put the new code into a module of its own (a folder that tools/arch-baseline/layers.json maps to its own module) or split the module.`
		}));
}

/** Ä1 target (utility-tree.md): a new field is declared by hand in at most 4 production files outside the DB */
const NEW_FIELD_MAX = 4;

/** Warnings, never failures: metrics that vary with the task or the time window. */
export function advise(
	a: {
		prSize?: Ratchet['prSizeWarn'];
		coChange?: number;
		technicalAdded?: number;
		allowedAdded?: number;
		newFields?: { field: string; files: number }[];
	},
	r: Ratchet
): Finding[] {
	const w = r.prSizeWarn;
	const s = a.prSize;
	const findings: Finding[] = [];
	if (s && (s.files > w.files || s.modules > w.modules || s.layers > w.layers))
		findings.push({
			check: 'pr-size',
			message: `Ä1 change amplification: this pull request changes ${s.files} files, ${s.modules} modules and ${s.layers} layers of production code (9 of 10 features stay within ${w.files}, ${w.modules} and ${w.layers}). Consider splitting it, or note in the description which knowledge had to change in several places.`
		});
	if (a.coChange !== undefined && a.coChange > r.coChangeWarn)
		findings.push({
			check: 'co-change',
			message: `Ä1/AP1 hidden coupling: ${a.coChange} pairs of production files in different layers changed together in the last 6 months without importing each other (ratchet ${r.coChangeWarn}). Fix: look at the top pairs in m2-file-pairs-units-prod.csv; the knowledge they share belongs in one place.`
		});
	if ((a.technicalAdded ?? 0) > 0)
		findings.push({
			check: 'technical',
			message: `Ä4/AP2: tools/fitness/ratchet.json has ${a.technicalAdded} technical check(s) in the BFF that the base does not list. Confirm in the review that each new entry checks a format (UUID, ISO date of a query parameter), not a domain rule or form input; those belong to the backend.`
		});
	if ((a.allowedAdded ?? 0) > 0)
		findings.push({
			check: 'frontend-allowed',
			message: `Ä4/AP2: tools/fitness/ratchet.json has ${a.allowedAdded} display or pre-check entr(ies) in the frontend that the base does not list. Confirm in the review that each display entry branches on a status value alone or checks a format, and that each pre-check's backend test refuses the same input with its code (#815).`
		});
	for (const f of a.newFields ?? [])
		if (f.files > NEW_FIELD_MAX)
			findings.push({
				check: 'new-field',
				message: `Ä1/AP1 «Eine Form hat eine Quelle»: the new field ${f.field} is declared by hand in ${f.files} frontend and BFF files (target ${NEW_FIELD_MAX}). Fix: take it from the area's mapper or the backend's API type instead of declaring it again in each layer.`
			});
	return findings;
}

/** #1272: the structure report's indicators and each production file's maintainability index (fallow), on one commit */
export type Structure = {
	kpis: Kpi[];
	maintainability: Record<string, number>;
	penalties?: Record<string, number>;
	/** fan-out per file and its functions above fallow's thresholds, for the message of a maintainability drop (#1607) */
	fanOut?: Record<string, number>;
	functions?: Record<string, string[]>;
};

/** #1533 (decided 2026-12-05): a drop of the health score that only the coupling penalty explains does not block; the
 * coupling penalty follows the fan-in p95 of all files, which the files main adds meanwhile move */
const onlyCoupling = (base: Structure, head: Structure) =>
	!!base.penalties && !!head.penalties && Object.entries(head.penalties).every(([k, v]) => k === 'coupling' || v <= (base.penalties![k] ?? 0));
/** Files of the pull request: changed ones as [base path, head path] (a rename included), added ones by their path */
export type FileChanges = { changed: [string, string][]; added: string[] };

/** fallow's maintainability index subtracts min(4·ln(fan-out + 1), 15) for the file's imports */
const importPenalty = (fanOut = 0) => Math.min(4 * Math.log(fanOut + 1), 15);

/** #1272: red when a changed file's maintainability drops by more than 1 point; a smaller drop is a hint (#1396), and so
 * is a drop that new imports alone explain (#1607, 1) */
export function structureFindings(base: Structure, head: Structure, files: FileChanges, r: Ratchet): Finding[] {
	const findings: Finding[] = [];
	for (const [was, is] of files.changed) {
		const [before, after] = [base.maintainability[was], head.maintainability[is]];
		if (before === undefined || after === undefined || after >= before) continue;
		const imports = importPenalty(head.fanOut?.[is]) - importPenalty(base.fanOut?.[was]);
		const hint = Math.round((before - after) * 100) <= 100 || Math.round((before - after - imports) * 100) <= 100;
		const functions = head.functions?.[is]?.length ? ` Its functions above fallow's thresholds: ${head.functions[is].join('; ')}.` : '';
		findings.push({
			check: 'structure-maintainability',
			message: `Ä1: ${is}: maintainability ${before} → ${after} (at least ${+(before - 1).toFixed(1)} needed, fallow).${functions} Fix: cut branches (\`??\`, \`?.\`, \`||\`, \`&&\`, ternaries) in the functions you touched (\`bunx fallow health --format json\`); never split a file for the score (#1411).`,
			...(hint && { hint: true as const })
		});
	}
	const [b, h] = [values(base), values(head)];
	const kpi = (check: string, worse: boolean, message: string) => worse && findings.push({ check, message: `Ä1: ${message} Fix: ${FIX[check]}` });
	kpi('structure-health', h.health < b.health && !onlyCoupling(base, head), `the fallow health score drops from ${b.health} to ${h.health}.`);
	const allowed = new Set((r.exceptions.newFiles ?? []).map((e) => e.path));
	for (const path of files.added) {
		const mi = head.maintainability[path];
		if (mi !== undefined && mi < LIMITS.maintainability[0] && !allowed.has(path))
			findings.push({ check: 'structure-new-file', message: `Ä1: the new file ${path} has maintainability ${mi} (green from ${LIMITS.maintainability[0]}, LIMITS in tools/arch-baseline/structure.ts). Fix: split long or deeply nested functions; an exception is an entry in \`exceptions.newFiles\` of tools/fitness/ratchet.json with its reason, only for a file this pull request adds, with \`Gate change approved: #n\` in the pull request text.` });
	}
	kpi('structure-xs', h.xs > b.xs, `XS (excess of fat and tangled code, in % of code lines) rises from ${b.xs} to ${h.xs}.`);
	return findings;
}

/** #1272: the pull request's files from `git diff --name-status -M` */
export function fileChanges(nameStatus: string): FileChanges {
	const rows = nameStatus.split('\n').filter(Boolean).map((l) => l.split('\t'));
	return {
		changed: rows.filter(([s]) => s === 'M' || s.startsWith('R')).map(([, was, is]) => [was, is ?? was]),
		added: rows.filter(([s]) => s === 'A').map(([, path]) => path)
	};
}

const values = (s: Structure) => Object.fromEntries(s.kpis.map((k) => [k.key, k.value]));
/** Indicators whose rise (XS) or drop (health score) makes the pull request red; the others are hints */
const GATED: Record<string, 1 | -1> = { xs: 1, health: -1 };

/** #1272: every indicator of the structure report as base → pull request, as a markdown table */
export function structureTable(base: Structure, head: Structure): string {
	const b = values(base);
	const rows = head.kpis.map(({ key, label, value }) => {
		const was = b[key];
		const mark = was === undefined || was === value ? '' : GATED[key] && Math.sign(value - was) === GATED[key] ? ' (red)' : GATED[key] ? '' : ' (hint)';
		return `| ${label} | ${was ?? '–'} | ${value}${mark} |`;
	});
	return ['| Indicator | Base | Pull request |', '|---|---|---|', ...rows].join('\n');
}

const FIX: Record<string, string> = {
	'structure-health': 'run `bunx fallow health` and remove what it penalises (dead code, complex or long functions, duplication) in the changed code.',
	'structure-xs': 'keep files under 400 lines, functions under fallow\'s thresholds and modules out of cycles (`bun run structure:report` shows where).'
};

/** #922 (P2): a route that needs more database queries than the ratchet allows, e.g. one query per statement (#919) */
export function queryFindings(counts: Record<string, number>, r: Ratchet): Finding[] {
	return Object.entries(counts)
		.filter(([route, n]) => n > (r.routeQueries?.[route] ?? Infinity))
		.map(([route, n]) => ({
			check: 'route-queries',
			message: `P2 «Wartezeit nach einem Klick»: ${route} needs ${n} queries (ratchet ${r.routeQueries![route]}) on the dataset of tools/fitness/p2-benchmark.ts. Fix: load per list, not per row (one query for all rows, or once per building and period as in #919), instead of raising the ratchet.`
		}));
}

/** The query limits after a run: fewer stay fewer, a route the ratchet does not list yet gets its count */
export const tightenQueries = (counts: Record<string, number>, r: Ratchet) =>
	Object.fromEntries(Object.entries(counts).map(([route, n]) => [route, Math.min(n, r.routeQueries?.[route] ?? n)]));

/** Size of each exception list: entries, and for value lists the files each may span. */
const exceptionSizes = ({ exceptions: x }: Ratchet) => ({
	bffDecisions: x.bffDecisions.length,
	bffDates: x.bffDates?.length,
	frontendDecisions: x.frontendDecisions?.length,
	literalSets: x.literalSets.reduce((n, e) => n + e.files, 0),
	entityMirrors: x.entityMirrors.reduce((n, e) => n + e.paths.length, 0),
	moduleCycles: x.moduleCycles.length,
	unstableDependencies: x.unstableDependencies?.length
});

/**
 * Ratchet rule: a threshold never rises and an exception list never grows, compared with the base branch's file. An
 * entry may change (a renamed file, a reformatted line) as long as its list does not grow.
 */
// `queriesApproved`: a commit since the base says `Gate change approved: #n` (#1533): only routeQueries may then rise
export function loosened(working: Ratchet, base: Ratchet, added: (path: string) => boolean = () => false, queriesApproved = false): Finding[] {
	const findings: Finding[] = [];
	const loose = (message: string) =>
		findings.push({ check: 'ratchet', message: `tools/fitness/ratchet.json: ${message} The ratchet only tightens; fix the code instead.` });
	for (const k of ['median', 'p90', 'max'] as const)
		if (working.fieldSpread[k] > base.fieldSpread[k]) loose(`fieldSpread.${k} rose from ${base.fieldSpread[k]} to ${working.fieldSpread[k]}.`);
	loosenedQueries(working.routeQueries, base.routeQueries, queriesApproved).forEach(loose);
	const [now, before] = [exceptionSizes(working), exceptionSizes(base)];
	// a list the base does not have yet comes with the check that needs it (visible in the diff)
	for (const k of Object.keys(now) as (keyof typeof now)[])
		if (before[k] !== undefined && now[k] === undefined) loose(`exceptions.${k} was removed; keep it, empty, so it cannot come back with entries unseen.`);
		else if (before[k] !== undefined && (now[k] ?? 0) > before[k]) loose(`exceptions.${k} grew from ${before[k]} to ${now[k]}.`);
	loosenedFat(working.fat, base.fat).forEach(loose);
	loosenedNewFiles(working.exceptions.newFiles, base.exceptions.newFiles, added).forEach(loose);
	return findings;
}

/** A route's limit stays; it rises only with an approval (#1533, decided 2026-12-05) */
function loosenedQueries(w: Ratchet['routeQueries'], b: Ratchet['routeQueries'], approved: boolean): string[] {
	return Object.entries(b ?? {}).flatMap(([route, limit]) => {
		const now = w?.[route];
		if (now === undefined) return [`routeQueries.${route} was removed; keep its limit.`];
		return now > limit && !approved ? [`routeQueries.${route} rose from ${limit} to ${now}.`] : [];
	});
}

/** #1272 (decided 2026-11-09): an entry may come only with the file the pull request adds */
function loosenedNewFiles(w: Ratchet['exceptions']['newFiles'], b: Ratchet['exceptions']['newFiles'], added: (path: string) => boolean): string[] {
	if (b && !w) return ['exceptions.newFiles was removed; keep it, empty, so it cannot come back with entries unseen.'];
	return unlisted(w ?? [], b ?? [], (x) => x.path)
		.filter((e) => !added(e.path))
		.map((e) => `exceptions.newFiles lists ${e.path}, which this pull request does not add; only a file it adds may be listed.`);
}

/** A fat entry the base does not have (a renamed file included) or one with a higher limit loosens the ratchet. */
function loosenedFat(w?: Fat, b?: Fat): string[] {
	if (b && !w) return ['fat was removed; keep it, so the check stays on.'];
	return b && w ? [...loosenedFatFiles(w, b), ...loosenedFatModules(w, b), ...w.roots.filter((r) => !b.roots.some((x) => x.module === r.module)).map((r) => `fat.roots.${r.module} was added.`)] : [];
}

const loosenedFatFiles = (w: Fat, b: Fat) =>
	Object.entries(w.files).flatMap(([path, lines]) => {
		const was = b.files[path];
		if (was === undefined) return [`fat.files.${path} was added with ${lines} lines.`];
		return lines > was ? [`fat.files.${path} rose to ${lines} lines.`] : [];
	});

const loosenedFatModules = (w: Fat, b: Fat) =>
	Object.entries(w.modules).flatMap(([module, x]) => {
		const was = b.modules[module];
		const size = `${x.files} files and ${x.ce} module dependencies`;
		if (!was) return [`fat.modules.${module} was added with ${size}.`];
		return x.files > was.files || x.ce > was.ce ? [`fat.modules.${module} rose to ${size}.`] : [];
	});

/**
 * The ratchet after an improvement: lower thresholds stay lower, and exceptions the code no longer needs drop out.
 * `changed` (the paths the branch changes against `--base`): only their fat limits are lowered (#1411).
 */
export function tighten(m: Measured, r: Ratchet, changed?: string[]): Ratchet {
	const x = r.exceptions;
	const fieldSpread = { median: 0, p90: 0, max: 0 };
	for (const k of ['median', 'p90', 'max'] as const) fieldSpread[k] = Math.min(m.fieldSpread[k], r.fieldSpread[k]);
	const decisionKey = (d: { path: string; line: string }) => `${d.path}\t${d.line}`;
	const found = unlisted(m.bffDecisions, r.technical, decisionKey);
	const stale = unlisted(x.bffDecisions, found, decisionKey);
	const staleDates = unlisted(x.bffDates ?? [], unlisted(found, x.bffDecisions, decisionKey), decisionKey);
	const frontendFound = unlisted(m.frontendDecisions ?? [], [...(r.display ?? []), ...(r.preChecks ?? [])], decisionKey);
	const staleFrontend = unlisted(x.frontendDecisions ?? [], frontendFound, decisionKey);
	const files = (values: string) => m.literalSets.find((s) => s.values === values)?.files ?? 0;
	const mirrors = new Set(m.entityMirrors.map((e) => `${e.table}\t${e.path}`));
	return {
		...r,
		...(r.fat && m.fat && { fat: tightenFat(m.fat, r.fat, changed) }),
		fieldSpread,
		exceptions: {
			bffDecisions: x.bffDecisions.filter((d) => !stale.includes(d)),
			literalSets: x.literalSets.map((s) => ({ ...s, files: Math.min(s.files, files(s.values)) })).filter((s) => s.files > 0),
			entityMirrors: x.entityMirrors
				.map((e) => ({ ...e, paths: e.paths.filter((p) => mirrors.has(`${e.table}\t${p}`)) }))
				.filter((e) => e.paths.length > 0),
			moduleCycles: x.moduleCycles.filter((c) => m.moduleCycles.includes(c.modules)),
			...(x.unstableDependencies && { unstableDependencies: x.unstableDependencies.filter((u) => m.unstable?.some((v) => v.from === u.from && v.to === u.to)) }),
			...(x.newFiles && { newFiles: x.newFiles }),
			...(x.bffDates && { bffDates: x.bffDates.filter((d) => !staleDates.includes(d)) }),
			...(x.frontendDecisions && { frontendDecisions: x.frontendDecisions.filter((d) => !staleFrontend.includes(d)) })
		}
	};
}

function tightenFat(m: NonNullable<Measured['fat']>, r: Fat, changed?: string[]): Fat {
	// a limit the branch does not touch stays, so a parallel merge into that file cannot turn main red (#1411)
	const touched = (p: string) => !changed || changed.includes(p);
	const files = Object.entries(r.files).flatMap(([p, n]) => {
		const f = touched(p) ? m.files.find((x) => x.path === p) : { lines: n };
		return f ? [[p, Math.min(f.lines, n)]] : [];
	});
	const modules = Object.entries(r.modules).flatMap(([mod, n]) => {
		const x = !changed || changed.some((p) => classify(p).module === mod) ? m.modules.find((y) => y.module === mod) : n;
		return x ? [[mod, { files: Math.min(x.files, n.files), ce: Math.min(x.ce, n.ce) }]] : [];
	});
	return { files: Object.fromEntries(files), modules: Object.fromEntries(modules), roots: r.roots };
}

/** Items left after taking out one listed entry per occurrence (a multiset difference by key). */
function unlisted<T, L>(items: T[], listed: L[], key: (x: T | L) => string): T[] {
	const left = new Map<string, number>();
	for (const l of listed) left.set(key(l), (left.get(key(l)) ?? 0) + 1);
	return items.filter((i) => {
		const n = left.get(key(i)) ?? 0;
		left.set(key(i), n - 1);
		return n <= 0;
	});
}

// ---------------------------------------------------------------- measuring (the phase 0 scripts) and the command line
// bun tools/fitness/fitness.ts [--base <ref>] [--structure [--working-tree]] [--update] [--cochange] [--format github]
//   --base      compare the ratchet with the merge-base's file and report the change size against it
//   --structure with --base: the structure report's indicators and changed files' maintainability, base → HEAD (#1272;
//               each commit measured in a worktree); --working-tree: this checkout's working tree instead of HEAD
//   --update    with --base: write improved values into ratchet.json (the ratchet only tightens; fat limits only of
//               the files and modules the branch changes, #1411)
//   --cochange  co-change coupling of the last 6 months (needs the full git history; nightly)

const scripts = (out: string, names: string[], env: Record<string, string> = {}) => {
	// 04 and 05 read fallow's per-file scores only for columns the checks do not use
	writeFileSync(join(out, 'fallow-health.json'), '{"file_scores":[],"hotspots":[]}');
	for (const s of names) {
		const p = spawnSync('bun', [join(ROOT, 'tools/arch-baseline', s)], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env, ARCH_OUT: out } });
		if (p.status !== 0) throw new Error(`${s}: ${p.stderr}`);
	}
	return (name: string): Record<string, string>[] => JSON.parse(readFileSync(join(out, name + '.json'), 'utf8'));
};

// A date compared with today, or today handed to a function that decides by it (#788); not `today: localToday()`
// before, after or on today (#815 part D: also equal or not)
const DATE_CMP = /(?<![=])(?:[<>]=?|[!=]==)\s*(?:localToday\(\)|(?:\w+\.)?\btoday\b)|(?:localToday\(\)|\btoday\b)\s*(?:[<>]|[!=]==)/;
const TODAY_ARG = /[(,]\s*(?:localToday\(\)|(?:\w+\.)?today)\s*[,)]|^\s*localToday\(\)\s*[,)]/; // the last: a wrapped argument line

/** A line of BFF code that makes a domain decision: a status comparison, an anchored regex, a date against today */
export const decides = (line: string) =>
	[...line.matchAll(STATUS_CMP), ...line.matchAll(ANCHORED_RE)].length > 0 || DATE_CMP.test(line) || TODAY_ARG.test(line);

const BFF_FILE = /^src\/lib\/server\/|\+(page|layout)\.server\.ts$|\+server\.ts$|^src\/hooks\.server\.ts$/;
/** #815: the frontend's own code: every component and non-server `.ts` under src/; tests, types and Paraglide not */
export const isFrontendFile = (p: string) =>
	p.startsWith('src/') &&
	(p.endsWith('.svelte') || (p.endsWith('.ts') && !p.endsWith('.d.ts'))) &&
	!BFF_FILE.test(p) &&
	!/__tests__|\/paraglide\//.test(p);
const decisionsIn = (paths: string[]) =>
	paths.flatMap((path) =>
		readFileSync(join(ROOT, path), 'utf8')
			.split('\n')
			.filter(decides)
			.map((l) => ({ path, line: l.trim() }))
	);

/** A runtime import between src/ and backend/, or any import against the layer direction: a component into the BFF,
 * the shared types into the frontend (#857) */
export const crossesBoundary = (e: Record<string, string>) =>
	(e.type_only === 'no' && e.from.split('/')[0] !== e.to.split('/')[0] && [e.from, e.to].every((p) => /^(src|backend)\//.test(p))) ||
	(e.from_layer === 'FE' && e.to_layer === 'BFF') ||
	(e.from_layer === 'Shared/Contracts' && e.to_layer === 'FE');

function measure(out: string): Measured {
	const read = scripts(out, ['01-map.ts', '02-imports.ts', '05-knowledge.ts']);
	const spread = read('m4-field-spread.csv')
		.map(handDeclared)
		.sort((a, b) => a - b);
	const src = git(['ls-files', 'src']).split('\n');
	const bff = src.filter((p) => BFF_FILE.test(p) && p.endsWith('.ts'));
	const isProdModule = (m: string) => /^(fe|bff|be|db|shared):/.test(m);
	return {
		fieldSpread: { median: median(spread), p90: quantile(spread, 0.9), max: spread.at(-1) ?? 0 },
		bffDecisions: decisionsIn(bff),
		frontendDecisions: decisionsIn(src.filter(isFrontendFile)),
		literalSets: read('m4-literal-sets.csv')
			.filter((r) => r.cross_layer === 'yes')
			.map((r) => ({ values: r.values, files: +r.files })),
		entityMirrors: read('m4-entity-mirror-files.csv')
			.filter((r) => r.path.startsWith('src/'))
			.map((r) => ({ table: r.table, path: r.path })),
		moduleCycles: read('cycles-module.csv')
			.map((r) => r.modules)
			.filter((c) => c.split(' ').every(isProdModule)),
		boundaryImports: read('imports-file.csv')
			.filter(crossesBoundary)
			.map((e) => `${e.from} -> ${e.to}`),
		...structureItems(read)
	};
}

/** The structure report's fat items (a module without code, migrations, has no XS, so it is never fat) and its dependencies against stability */
export function structureItems(read: (name: string) => Record<string, string>[]): Pick<Measured, 'fat' | 'unstable'> {
	const health = { findings: [], health_score: { score: 0, grade: '' }, vital_signs: { duplication_pct: 0, maintainability_avg: 0 } };
	const a = analyze({
		edges: read('imports-module.csv') as unknown as Input['edges'],
		cycles: read('cycles-module.csv') as unknown as Input['cycles'],
		files: read('files.csv') as unknown as Input['files'],
		health
	});
	const fat = {
		files: a.files.filter((f) => f.loc > LIMITS.fatFile).map((f) => ({ path: f.path, lines: f.loc })),
		modules: a.modules
			.filter((x) => (x.files > LIMITS.fatModule.files || x.ce > LIMITS.fatModule.ce) && a.files.some((f) => f.module === x.name))
			.map((x) => ({ module: x.name, files: x.files, ce: x.ce }))
	};
	return { fat, unstable: a.unstable };
}

function prSize(base: string) {
	const prod = changedFiles(base, 'HEAD')
		.map((f) => classify(f.path))
		.filter((c) => c.kind === 'prod' && ARCH_LAYERS.includes(c.layer));
	return { files: prod.length, modules: new Set(prod.map((c) => c.module)).size, layers: new Set(prod.map((c) => c.layer)).size };
}

/**
 * Ä1 counts a field in frontend and BFF files only, `src/lib/types.ts` (layer Shared/Contracts) among them: the backend,
 * `backend/src/api` included, is its source (#910)
 */
const handDeclared = (row: Record<string, string>) => +row.FE + +row.BFF + +row.Shared;

/** Fields of schema.ts that the base does not have, with their spread from the measurement in `out`. */
export function newFields(spread: Record<string, string>[], baseSchema: string) {
	const known = new Set(tablesOf(baseSchema).flatMap((t) => t.fields.map((f) => `${t.table}.${f}`)));
	return spread.map((r) => ({ field: `${r.table}.${r.field}`, files: handDeclared(r) })).filter((f) => !known.has(f.field));
}

/** Technical checks the working ratchet lists and the base does not, a replaced entry included. */
export function addedTechnical(working: Ratchet, base: Ratchet): number {
	return unlisted(working.technical, base.technical, (t) => `${t.path}\t${t.line}`).length;
}

/** #815: display and pre-check entries the base does not list */
export function addedAllowed(working: Ratchet, base: Ratchet): number {
	const all = (r: Ratchet) => [...(r.display ?? []), ...(r.preChecks ?? [])];
	return unlisted(all(working), all(base), (t) => `${t.path}\t${t.line}`).length;
}

/** measure.sh's name for this checkout's working tree instead of a commit */
const WORKING_TREE = '--working-tree';

/** #1272: the structure report's indicators and the production files' maintainability on one commit (measure.sh) */
function structureAt(commit: string, keep?: string): Structure {
	const out = keep ?? mkdtempSync(join(tmpdir(), 'structure-'));
	mkdirSync(out, { recursive: true });
	try {
		return structureIn(out, commit);
	} finally {
		if (!keep) rmSync(out, { recursive: true, force: true });
	}
}

function structureIn(out: string, commit: string): Structure {
	const p = spawnSync(join(ROOT, 'tools/arch-baseline/measure.sh'), [commit, out], { encoding: 'utf8' });
	if (p.status !== 0) throw new Error(`measure.sh ${commit}: ${p.stderr}`);
	const json = (name: string) => JSON.parse(readFileSync(join(out, name), 'utf8') || 'null');
	const health = json('fallow-health.json');
	if (!health) throw new Error(`fallow health gave no result on ${commit} (run it there by hand to see why)`);
	const a = analyze({ edges: json('imports-module.csv.json'), cycles: json('cycles-module.csv.json'), files: json('files.csv.json'), health, gaps: json('fallow-gaps.json')?.coverage_gaps });
	const prod = new Set(a.files.map((f) => f.path));
	const scores: { path: string; maintainability_index: number; fan_out: number }[] = health.file_scores.filter((f: { path: string }) => prod.has(f.path));
	const functions: Record<string, string[]> = {};
	for (const f of (health.findings ?? []) as { path: string; name: string; line: number; cyclomatic: number; cognitive: number }[])
		(functions[f.path] ??= []).push(`${f.name} (line ${f.line}, cyclomatic ${f.cyclomatic}, cognitive ${f.cognitive})`);
	return {
		kpis: a.kpis,
		maintainability: Object.fromEntries(scores.map((f) => [f.path, f.maintainability_index])),
		penalties: health.health_score?.penalties,
		fanOut: Object.fromEntries(scores.map((f) => [f.path, f.fan_out])),
		functions
	};
}

function coChange(out: string) {
	const since = new Date(Date.now() - 183 * 864e5).toISOString().slice(0, 10);
	const read = scripts(out, ['02-imports.ts', '03-history.ts', '04-metrics.ts'], { ARCH_SINCE: since, ARCH_BASE: 'HEAD' });
	return read('m2-file-pairs-units-prod.csv').filter((r) => r.cross_layer === 'cross' && r.import === 'no').length;
}

if (import.meta.main) {
	const args = process.argv.slice(2);
	const opt = (name: string) => (args.includes(name) ? (args[args.indexOf(name) + 1] ?? '') : undefined);
	const github = opt('--format') === 'github';
	if (args.includes('--update') && !opt('--base')) {
		// without a base every fat limit would drop, also of files a parallel pull request grows (#1411)
		console.log('--update needs --base origin/main\nFitness: 1 errors, 0 warnings');
		process.exit(1);
	}
	const file = join(ROOT, 'tools/fitness/ratchet.json');
	const ratchet: Ratchet = JSON.parse(readFileSync(file, 'utf8'));
	const out = mkdtempSync(join(tmpdir(), 'fitness-'));
	const base = opt('--base') && git(['merge-base', opt('--base')!, 'HEAD']).trim();
	const cochange = args.includes('--cochange');
	const m = cochange ? undefined : measure(out);
	let baseRatchet: Ratchet | undefined;
	if (base) {
		try {
			baseRatchet = JSON.parse(git(['show', `${base}:tools/fitness/ratchet.json`]));
		} catch {
			// the base has no ratchet yet: this change introduces it
		}
	}
	const errors = [...(m ? judge(m, ratchet) : []), ...(base && baseRatchet
			? loosened(
					ratchet,
					baseRatchet,
					(path) => git(['diff', '--name-only', '--diff-filter=A', base, 'HEAD', '--', path]).trim() === path,
					// in the commits, so the run on main after the merge sees it too; CI checks the line in the PR text
					git(['log', '--format=%B', `${base}..HEAD`]).includes('Gate change approved: #')
				)
			: [])];
	if (base && args.includes('--structure')) {
		// REVIEW_DIR: keep both measurements and the table for the reviewer report (tools/review-report, #1273)
		const review = process.env.REVIEW_DIR;
		// --working-tree: the commit about to be made (fitness gate, #1607), not HEAD
		const tree = args.includes('--working-tree');
		const [before, after] = [structureAt(base, review && resolve(review, 'base')), structureAt(tree ? WORKING_TREE : 'HEAD', review && resolve(review, 'head'))];
		const found = structureFindings(before, after, fileChanges(git(['diff', '--name-status', '-M', base, ...(tree ? [] : ['HEAD'])])), ratchet);
		errors.push(...found.filter((f) => !f.hint));
		const hints = found.filter((f) => f.hint).map((f) => `- ${f.message.split(' Fix')[0]} (a hint: at most 1 point, #1396, or only new imports, #1607)\n`);
		const table = `### Structure: base → pull request\n\n${structureTable(before, after)}\n${hints.length ? '\n' + hints.join('') : ''}`;
		console.log(table);
		if (review) writeFileSync(join(review, 'structure.md'), structureTable(before, after) + '\n');
		if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, table);
	}
	const pairs = cochange ? coChange(out) : undefined;
	const technicalAdded = baseRatchet ? addedTechnical(ratchet, baseRatchet) : 0;
	const allowedAdded = baseRatchet ? addedAllowed(ratchet, baseRatchet) : 0;
	const warnings = advise({ prSize: base && !cochange ? prSize(base) : undefined, coChange: pairs, technicalAdded, allowedAdded, newFields: base && m ? newFields(JSON.parse(readFileSync(join(out, 'm4-field-spread.csv.json'), 'utf8')), git(['show', `${base}:backend/src/db/schema.ts`])) : undefined }, ratchet);
	if (pairs !== undefined) console.log(`Fitness: ${pairs} production file pairs across layers change together without an import (6 months)`);
	const say = (level: 'error' | 'warning', f: Finding) => console.log(github ? `::${level} title=Fitness ${f.check}::${f.message}` : `${level} [${f.check}] ${f.message}`);
	errors.forEach((f) => say('error', f));
	warnings.forEach((f) => say('warning', f));
	if (m) {
		const values = `field spread median ${m.fieldSpread.median}, P90 ${m.fieldSpread.p90}, max ${m.fieldSpread.max}; BFF decisions ${m.bffDecisions.length}; frontend decisions ${m.frontendDecisions?.length ?? 0} (exceptions ${ratchet.exceptions.frontendDecisions?.length ?? 0}); cross-layer value lists ${m.literalSets.length}; entity mirrors ${m.entityMirrors.length}; module cycles ${m.moduleCycles.length}; boundary imports ${m.boundaryImports.length}; fat files ${m.fat?.files.length ?? 0}; fat modules ${m.fat?.modules.length ?? 0}; dependencies against stability ${m.unstable?.length ?? 0}`;
		console.log(`Fitness: ${values}`);
		if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Architecture fitness\n\n${values}\n`);
	}
	if (args.includes('--update') && !errors.length) {
		const next = m ? tighten(m, ratchet, git(['diff', '--name-only', '--no-renames', base!]).split('\n')) : ratchet;
		next.coChangeWarn = Math.min(pairs ?? Infinity, ratchet.coChangeWarn);
		writeFileSync(file, JSON.stringify(next, null, '\t') + '\n');
		console.log('ratchet.json tightened to the measured values');
	}
	rmSync(out, { recursive: true, force: true });
	console.log(`Fitness: ${errors.length} errors, ${warnings.length} warnings`);
	process.exit(errors.length ? 1 : 0);
}
