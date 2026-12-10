import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Kpi } from '../arch-baseline/structure';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { addedAllowed, addedTechnical, advise, crossesBoundary, decides, isFrontendFile, structureItems, judge, loosened, newFields, queryFindings, fileChanges, structureFindings, structureTable, tighten, tightenQueries, type Measured, type Ratchet } from './fitness';

const ratchet: Ratchet = {
	fieldSpread: { median: 6, p90: 19, max: 60 },
	technical: [],
	exceptions: { bffDecisions: [], literalSets: [], entityMirrors: [], moduleCycles: [] },
	prSizeWarn: { files: 31, modules: 20, layers: 5 },
	coChangeWarn: 28
};
const clean: Measured = {
	fieldSpread: { median: 6, p90: 19, max: 60 },
	bffDecisions: [],
	literalSets: [],
	entityMirrors: [],
	moduleCycles: [],
	boundaryImports: []
};

describe('judge', () => {
	it('passes when every value holds the ratchet', () => {
		expect(judge(clean, ratchet)).toEqual([]);
	});

	it('fails when the field spread gets worse', () => {
		const findings = judge({ ...clean, fieldSpread: { median: 7, p90: 19, max: 60 } }, ratchet);
		expect(findings).toHaveLength(1);
		expect(findings[0].check).toBe('field-spread');
		expect(findings[0].message).toContain('AP1');
	});

	it('fails on a domain decision in the BFF that neither an exception nor the technical list covers', () => {
		const line = "if (contract.status === 'ended') return null;";
		const r: Ratchet = {
			...ratchet,
			technical: [{ path: 'src/routes/x/+page.server.ts', line: 'const day = /^\\d{4}-\\d{2}-\\d{2}$/;', reason: 'query parameter' }],
			exceptions: { ...ratchet.exceptions, bffDecisions: [{ path: 'src/lib/server/a.ts', line, reason: 'legacy', scenario: 'Ä4' }] }
		};
		const decisions = [
			{ path: 'src/lib/server/a.ts', line },
			{ path: 'src/routes/x/+page.server.ts', line: "const day = /^\\d{4}-\\d{2}-\\d{2}$/;" },
			{ path: 'src/lib/server/b.ts', line }
		];
		const findings = judge({ ...clean, bffDecisions: decisions }, r);
		expect(findings.map((f) => f.check)).toEqual(['bff-decision']);
		expect(findings[0].message).toContain('src/lib/server/b.ts');
		expect(findings[0].message).toContain('AP2');
	});

	it('fails on a value list in a new layer pair or in more files than listed', () => {
		const r: Ratchet = {
			...ratchet,
			exceptions: { ...ratchet.exceptions, literalSets: [{ values: 'active|ended|future', files: 4, reason: 'legacy', scenario: 'Ä1' }] }
		};
		const sets = [
			{ values: 'active|ended|future', files: 5 },
			{ values: 'draft|sent', files: 2 }
		];
		const findings = judge({ ...clean, literalSets: sets }, r);
		expect(findings.map((f) => f.check)).toEqual(['literal-set', 'literal-set']);
		expect(findings[0].message).toContain('active|ended|future');
		expect(findings[1].message).toContain('draft|sent');
	});

	it('fails on a new file outside the backend that mirrors a table', () => {
		const r: Ratchet = {
			...ratchet,
			exceptions: { ...ratchet.exceptions, entityMirrors: [{ table: 'tenants', paths: ['src/lib/types.ts'], reason: 'legacy', scenario: 'Ä1' }] }
		};
		const mirrors = [
			{ table: 'tenants', path: 'src/lib/types.ts' },
			{ table: 'tenants', path: 'src/lib/server/tenant-copy.ts' }
		];
		const findings = judge({ ...clean, entityMirrors: mirrors }, r);
		expect(findings.map((f) => f.check)).toEqual(['entity-mirror']);
		expect(findings[0].message).toContain('src/lib/server/tenant-copy.ts');
	});

	it('refuses a type import from a component into the BFF and from the shared types into the frontend (#857)', () => {
		const edge = (from: string, to: string, type_only: string, from_layer: string, to_layer: string) => ({ from, to, type_only, from_layer, to_layer });
		expect(crossesBoundary(edge('src/routes/a/X.svelte', 'src/lib/server/y.ts', 'yes', 'FE', 'BFF'))).toBe(true);
		expect(crossesBoundary(edge('src/lib/types.ts', 'src/lib/z.ts', 'yes', 'Shared/Contracts', 'FE'))).toBe(true);
		expect(crossesBoundary(edge('src/lib/x.ts', 'backend/src/api/y.ts', 'yes', 'FE', 'Backend'))).toBe(false);
		expect(crossesBoundary(edge('src/lib/x.ts', 'backend/src/services/y.ts', 'no', 'FE', 'Backend'))).toBe(true);
		expect(crossesBoundary(edge('src/lib/server/y.ts', 'src/lib/types.ts', 'yes', 'BFF', 'Shared/Contracts'))).toBe(false);
	});

	it('names the layer direction and its fix for an import against it (#857)', () => {
		const findings = judge({ ...clean, boundaryImports: ['src/routes/a/X.svelte -> src/lib/server/y.ts'] }, ratchet);
		expect(findings[0].message).toContain('against the layer direction');
		expect(findings[0].message).toContain('./$types');
	});

	it('fails on a new module cycle and on a runtime import across the HTTP boundary', () => {
		const r: Ratchet = {
			...ratchet,
			exceptions: { ...ratchet.exceptions, moduleCycles: [{ modules: 'fe:lib/navigation fe:ui', reason: 'legacy', scenario: 'Ä1' }] }
		};
		const findings = judge(
			{
				...clean,
				moduleCycles: ['fe:lib/navigation fe:ui', 'bff:lib/server fe:lib'],
				boundaryImports: ['src/lib/x.ts -> backend/src/services/y.ts']
			},
			r
		);
		expect(findings.map((f) => f.check)).toEqual(['module-cycle', 'boundary-import']);
		expect(findings[0].message).toContain('bff:lib/server fe:lib');
		expect(findings[1].message).toContain('backend/src/services/y.ts');
		expect(findings[1].message).toContain('across the HTTP boundary');
	});
});

describe('loosened', () => {
	it('fails when a threshold rises or an exception is added, not when they shrink', () => {
		const base: Ratchet = {
			...ratchet,
			exceptions: { ...ratchet.exceptions, literalSets: [{ values: 'a|b', files: 3, reason: 'legacy', scenario: 'Ä1' }] }
		};
		const tighter: Ratchet = { ...ratchet, fieldSpread: { median: 5, p90: 19, max: 60 } };
		expect(loosened(tighter, base)).toEqual([]);
		const looser: Ratchet = {
			...base,
			fieldSpread: { median: 6, p90: 20, max: 60 },
			exceptions: {
				...base.exceptions,
				literalSets: [{ values: 'a|b', files: 4, reason: 'legacy', scenario: 'Ä1' }],
				moduleCycles: [{ modules: 'x y', reason: 'new', scenario: 'Ä1' }]
			}
		};
		expect(loosened(looser, base).map((f) => f.message)).toEqual([
			expect.stringContaining('fieldSpread.p90'),
			expect.stringContaining('literalSets'),
			expect.stringContaining('moduleCycles')
		]);
	});

	// #1533 (decided): only routeQueries may rise, and only with `Gate change approved: #n`; the rest still only tightens
	it('lässt routeQueries nur mit einer Freigabe steigen, alle anderen Schwellen nie', () => {
		const base: Ratchet = { ...ratchet, routeQueries: { '/api/v1/buildings': 3 } };
		const raised: Ratchet = { ...base, routeQueries: { '/api/v1/buildings': 4 }, fieldSpread: { median: 7, p90: 19, max: 60 } };
		expect(loosened(raised, base).map((f) => f.message)).toEqual([
			expect.stringContaining('fieldSpread.median'),
			expect.stringContaining('routeQueries./api/v1/buildings rose from 3 to 4')
		]);
		expect(loosened(raised, base, () => false, true).map((f) => f.message)).toEqual([expect.stringContaining('fieldSpread.median')]);
	});

	it('lets an exception change its text when the list does not grow (a renamed file, a reformatted line)', () => {
		const base: Ratchet = {
			...ratchet,
			exceptions: { ...ratchet.exceptions, bffDecisions: [{ path: 'a.ts', line: 'x', reason: 'r', scenario: 'Ä4' }] }
		};
		const renamed: Ratchet = {
			...base,
			exceptions: { ...base.exceptions, bffDecisions: [{ path: 'b.ts', line: 'x', reason: 'r', scenario: 'Ä4' }] }
		};
		expect(loosened(renamed, base)).toEqual([]);
	});

	it('lets a change bring a new exception list with the check that needs it, then holds it like the others', () => {
		const entry = { path: 'a.ts', line: 'x < today', reason: '#788', scenario: 'Ä4' };
		const withDates: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, bffDates: [entry] } };
		expect(loosened(withDates, ratchet)).toEqual([]);
		const more: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, bffDates: [entry, entry] } };
		expect(loosened(more, withDates).map((f) => f.message)).toEqual([expect.stringContaining('bffDates')]);
	});

	it('does not let a list go away, so it cannot come back later with entries unseen', () => {
		const withDates: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, bffDates: [] } };
		expect(loosened(ratchet, withDates).map((f) => f.message)).toEqual([expect.stringContaining('bffDates')]);
	});
});

describe('tighten', () => {
	it('writes improved values as the new ratchet and drops exceptions that are gone', () => {
		const r: Ratchet = {
			...ratchet,
			exceptions: {
				bffDecisions: [
					{ path: 'a.ts', line: 'x', reason: 'r', scenario: 'Ä4' },
					{ path: 'b.ts', line: 'y', reason: 'r', scenario: 'Ä4' }
				],
				literalSets: [
					{ values: 'a|b', files: 4, reason: 'r', scenario: 'Ä1' },
					{ values: 'c|d', files: 2, reason: 'r', scenario: 'Ä1' }
				],
				entityMirrors: [{ table: 't', paths: ['p.ts', 'q.ts'], reason: 'r', scenario: 'Ä1' }],
				moduleCycles: [{ modules: 'x y', reason: 'r', scenario: 'Ä1' }]
			}
		};
		const now: Measured = {
			fieldSpread: { median: 5, p90: 20, max: 60 },
			bffDecisions: [{ path: 'b.ts', line: 'y' }],
			literalSets: [{ values: 'a|b', files: 3 }],
			entityMirrors: [{ table: 't', path: 'q.ts' }],
			moduleCycles: [],
			boundaryImports: []
		};
		const t = tighten(now, r);
		expect(t.fieldSpread).toEqual({ median: 5, p90: 19, max: 60 });
		expect(t.exceptions.bffDecisions.map((e) => e.path)).toEqual(['b.ts']);
		expect(t.exceptions.literalSets).toEqual([{ values: 'a|b', files: 3, reason: 'r', scenario: 'Ä1' }]);
		expect(t.exceptions.entityMirrors).toEqual([{ table: 't', paths: ['q.ts'], reason: 'r', scenario: 'Ä1' }]);
		expect(t.exceptions.moduleCycles).toEqual([]);
	});
});

describe('advise', () => {
	it('warns when a pull request changes more production files, modules or layers than 9 of 10 features', () => {
		expect(advise({ prSize: { files: 31, modules: 20, layers: 5 } }, ratchet)).toEqual([]);
		const w = advise({ prSize: { files: 32, modules: 3, layers: 6 } }, ratchet);
		expect(w.map((f) => f.check)).toEqual(['pr-size']);
		expect(w[0].message).toContain('32 files');
		expect(w[0].message).toContain('6 layers');
	});

	it('warns when more production file pairs across layers change together without an import than the ratchet', () => {
		expect(advise({ coChange: 28 }, ratchet)).toEqual([]);
		const w = advise({ coChange: 30 }, ratchet);
		expect(w.map((f) => f.check)).toEqual(['co-change']);
		expect(w[0].message).toContain('30');
	});

	it('warns when the list of technical checks grows, so a review confirms the new entry is not a domain rule', () => {
		const w = advise({ technicalAdded: 1 }, ratchet);
		expect(w.map((f) => f.check)).toEqual(['technical']);
		expect(advise({ technicalAdded: 0 }, ratchet)).toEqual([]);
		expect(advise({ technicalAdded: -1 }, ratchet)).toEqual([]);
	});

	it('warns when a field new since the base is declared by hand in more than 4 production files outside the DB', () => {
		const w = advise(
			{
				newFields: [
					{ field: 'tenants.mailCountry', files: 5 },
					{ field: 'tenants.mailZip', files: 4 }
				]
			},
			ratchet
		);
		expect(w.map((f) => f.check)).toEqual(['new-field']);
		expect(w[0].message).toContain('tenants.mailCountry');
		expect(w[0].message).not.toContain('mailZip');
	});
});

describe('addedTechnical', () => {
	it('counts technical entries the base does not list, also when one replaces another', () => {
		const entry = (line: string) => ({ path: 'a.ts', line, reason: 'r' });
		const base: Ratchet = { ...ratchet, technical: [entry('x'), entry('y')] };
		expect(addedTechnical({ ...ratchet, technical: [entry('x')] }, base)).toBe(0);
		expect(addedTechnical({ ...ratchet, technical: [entry('x'), entry('z')] }, base)).toBe(1);
	});
});

describe('newFields', () => {
	// #910: only frontend and BFF files count, src/lib/types.ts (layer Shared/Contracts) among them; the backend is the source
	it('lists the fields of the spread that the base schema does not have, counted in frontend and BFF', () => {
		const baseSchema = "export const tenants = pgTable('tenants', {\n\tfirstName: varchar('first_name'),\n});\n";
		const spread = [
			{ table: 'tenants', field: 'firstName', prod_files: '18', FE: '4', BFF: '2', Backend: '12', Shared: '0' },
			{ table: 'tenants', field: 'mailCountry', prod_files: '9', FE: '3', BFF: '2', Backend: '3', Shared: '1' }
		];
		expect(newFields(spread, baseSchema)).toEqual([{ field: 'tenants.mailCountry', files: 6 }]);
	});
});

describe('decides', () => {
	it('finds a domain decision in a BFF line: a status, an anchored regex, a date against today', () => {
		expect(decides("if (s.status === 'paid') return;")).toBe(true);
		expect(decides('const day = /^\\d{4}-\\d{2}-\\d{2}$/;')).toBe(true);
		expect(decides('if (String(startDate).slice(0, 10) <= localToday() && !confirmed)')).toBe(true);
		expect(decides('String(c.endDate) < today &&')).toBe(true);
		expect(decides("contractEndError(endDate, String(contract.startDate ?? ''), localToday()) ??")).toBe(true);
		expect(decides('expiredContracts: expired(allContracts, today),')).toBe(true);
		expect(decides('\t\t\tlocalToday(),')).toBe(true); // an argument Prettier put on its own line
		// #815: today read from the page data is still today
		expect(decides('const pastEnd = $derived(pastEndConfirmation(endDate, data.today) !== null);')).toBe(true);
		// #815 part D: equal to today is a date against today too
		expect(decides('endDate === data.today')).toBe(true);
		expect(decides('if (localToday() !== day) return;')).toBe(true);
	});

	it('leaves lines that only pass today on or use arrows alone', () => {
		expect(decides('today: localToday(), // the server\'s day, for the Vertragsstatus')).toBe(false);
		expect(decides('const today = localToday();')).toBe(false);
		expect(decides('rows.map((r) => today)')).toBe(false);
		expect(decides("return { name: 'x' };")).toBe(false);
	});
});

describe('judge with date exceptions', () => {
	it('accepts a listed date derivation and refuses an unlisted one', () => {
		const line = 'String(c.endDate) < today &&';
		const r: Ratchet = {
			...ratchet,
			exceptions: { ...ratchet.exceptions, bffDates: [{ path: 'src/a.ts', line, reason: '#788', scenario: 'Ä4' }] }
		};
		const found = [
			{ path: 'src/a.ts', line },
			{ path: 'src/b.ts', line }
		];
		expect(judge({ ...clean, bffDecisions: found }, r).map((f) => f.message)).toEqual([expect.stringContaining('src/b.ts')]);
	});

	it('drops a date exception once the code no longer has it', () => {
		const kept = { path: 'src/a.ts', line: 'x < today', reason: '#788', scenario: 'Ä4' };
		const gone = { path: 'src/b.ts', line: 'y < today', reason: '#788', scenario: 'Ä4' };
		const r: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, bffDates: [kept, gone] } };
		const t = tighten({ ...clean, bffDecisions: [{ path: 'src/a.ts', line: 'x < today' }] }, r);
		expect(t.exceptions.bffDates).toEqual([kept]);
	});
});


// #815: the same check over the frontend; a display or format check and a proven pre-check are allowed, the rest is an
// exception that only shrinks
describe('judge in the frontend', () => {
	const line = 'if (billedUntil > today) return m.backend_billed_until_future();';
	const test = 'backend/src/__tests__/billed-until.pg.test.ts';
	const read = (path: string) => (path === test ? "expect(body).toMatchObject({ code: 'BILLED_UNTIL_FUTURE' })" : undefined);

	it('fails on a frontend derivation that no list covers, and names AP2 and the way out', () => {
		const findings = judge({ ...clean, frontendDecisions: [{ path: 'src/lib/a.ts', line }] }, ratchet, read);
		expect(findings.map((f) => f.check)).toEqual(['frontend-decision']);
		expect(findings[0].message).toContain('src/lib/a.ts');
		expect(findings[0].message).toContain('AP2');
	});

	it('accepts a listed display check, a listed exception and a pre-check its backend test proves', () => {
		const r: Ratchet = {
			...ratchet,
			display: [{ path: 'src/lib/b.svelte', line: "{#if status === 'draft'}", reason: 'status label' }],
			preChecks: [{ path: 'src/lib/a.ts', line, code: 'BILLED_UNTIL_FUTURE', test }],
			exceptions: { ...ratchet.exceptions, frontendDecisions: [{ path: 'src/lib/c.ts', line: 'x < today', reason: '#815', scenario: 'Ä4' }] }
		};
		const found = [
			{ path: 'src/lib/a.ts', line },
			{ path: 'src/lib/b.svelte', line: "{#if status === 'draft'}" },
			{ path: 'src/lib/c.ts', line: 'x < today' }
		];
		expect(judge({ ...clean, frontendDecisions: found }, r, read)).toEqual([]);
	});

	it('fails on a pre-check whose backend test does not refuse with its code', () => {
		const r: Ratchet = { ...ratchet, preChecks: [{ path: 'src/lib/a.ts', line, code: 'BILLED_UNTIL_PAST', test }] };
		const findings = judge({ ...clean, frontendDecisions: [{ path: 'src/lib/a.ts', line }] }, r, read);
		expect(findings.map((f) => f.check)).toEqual(['pre-check']);
		expect(findings[0].message).toContain('BILLED_UNTIL_PAST');
	});

	it('holds the frontend exceptions like the others and drops them once the code no longer has them', () => {
		const kept = { path: 'src/lib/c.ts', line: 'x < today', reason: '#815', scenario: 'Ä4' };
		const gone = { path: 'src/lib/d.ts', line: 'y < today', reason: '#815', scenario: 'Ä4' };
		const base: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, frontendDecisions: [kept] } };
		const more: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, frontendDecisions: [kept, gone] } };
		expect(loosened(more, base).map((f) => f.message)).toEqual([expect.stringContaining('frontendDecisions')]);
		const t = tighten({ ...clean, frontendDecisions: [{ path: 'src/lib/c.ts', line: 'x < today' }] }, more);
		expect(t.exceptions.frontendDecisions).toEqual([kept]);
	});

	it('warns when the display or pre-check list grows, so a review confirms the entry', () => {
		const base: Ratchet = { ...ratchet, display: [] };
		const working: Ratchet = { ...ratchet, display: [{ path: 'a.svelte', line: 'x', reason: 'format' }] };
		expect(addedAllowed(working, base)).toBe(1);
		expect(advise({ allowedAdded: 1 }, ratchet).map((f) => f.check)).toEqual(['frontend-allowed']);
	});
});

// review i815a C-3: the frontend is every non-server file under src/, not only src/lib and components
describe('isFrontendFile', () => {
	it('takes components, src/lib outside server/, universal loads and client hooks', () => {
		for (const p of ['src/lib/a.ts', 'src/routes/x/Y.svelte', 'src/routes/x/+page.ts', 'src/routes/config/help.ts', 'src/hooks.client.ts'])
			expect(isFrontendFile(p)).toBe(true);
	});

	it('leaves BFF files, tests and Paraglide', () => {
		for (const p of ['src/lib/server/a.ts', 'src/routes/x/+page.server.ts', 'src/routes/x/+server.ts', 'src/hooks.server.ts', 'src/__tests__/a.test.ts', 'src/lib/paraglide/messages.js', 'src/app.d.ts'])
			expect(isFrontendFile(p)).toBe(false);
	});
});

// #922 (P2): the database queries one call of a list or overview route sends, on a fixed dataset
describe('queries per route', () => {
	const withQueries: Ratchet = { ...ratchet, routeQueries: { '/api/v1/statements/outdated': 12, '/api/v1/buildings': 3 } };

	it('fails a route that needs more queries than the ratchet allows, not one that needs fewer', () => {
		const findings = queryFindings({ '/api/v1/statements/outdated': 40, '/api/v1/buildings': 2 }, withQueries);
		expect(findings.map((f) => f.message)).toEqual([expect.stringContaining('/api/v1/statements/outdated needs 40 queries (ratchet 12)')]);
	});

	it('tightens to fewer queries and records a route the ratchet does not list yet', () => {
		expect(tightenQueries({ '/api/v1/statements/outdated': 9, '/api/v1/buildings': 3, '/api/v1/tenants': 4 }, withQueries)).toEqual({
			'/api/v1/statements/outdated': 9,
			'/api/v1/buildings': 3,
			'/api/v1/tenants': 4
		});
	});

	it('counts a raised or removed route limit as loosening the ratchet', () => {
		const raised: Ratchet = { ...ratchet, routeQueries: { '/api/v1/statements/outdated': 13 } };
		expect(loosened(raised, withQueries).map((f) => f.message)).toEqual([
			expect.stringContaining('routeQueries./api/v1/statements/outdated rose from 12 to 13'),
			expect.stringContaining('routeQueries./api/v1/buildings was removed')
		]);
	});
});

describe('fette Dateien und Module (XS)', () => {
	const fat = { files: { 'backend/src/services/pdf.service.ts': 1446 }, modules: { 'fe:ui': { files: 56, ce: 9 } }, roots: [{ module: 'be:app', reason: 'composition root' }] };
	const r: Ratchet = { ...ratchet, fat };
	const measured = (files: { path: string; lines: number }[], modules: { module: string; files: number; ce: number }[]): Measured => ({ ...clean, fat: { files, modules } });

	it('lässt gelistete fette Dateien und Module so gross, wie sie sind, und eine Composition Root wachsen', () => {
		const m = measured([{ path: 'backend/src/services/pdf.service.ts', lines: 1446 }], [{ module: 'fe:ui', files: 56, ce: 15 }, { module: 'be:app', files: 1, ce: 40 }]);
		expect(judge(m, r)).toEqual([]);
	});

	it('meldet eine neue Datei über 400 Zeilen und eine gelistete, die weiter wächst', () => {
		const m = measured([{ path: 'backend/src/services/pdf.service.ts', lines: 1450 }, { path: 'src/lib/ui/Table.svelte', lines: 401 }], []);
		const findings = judge(m, r);
		expect(findings.map((f) => f.check)).toEqual(['fat-file', 'fat-file']);
		expect(findings[0].message).toContain('backend/src/services/pdf.service.ts has 1450 lines (allowed 1446)');
		expect(findings[1].message).toContain('src/lib/ui/Table.svelte has 401 lines (allowed 400)');
	});

	it('meldet ein neues Modul über 30 Dateien oder 15 Abhängigkeiten und ein gelistetes, das mehr Dateien bekommt', () => {
		const m = measured([], [{ module: 'fe:ui', files: 57, ce: 9 }, { module: 'be:services/x', files: 3, ce: 16 }]);
		const findings = judge(m, r);
		expect(findings.map((f) => f.check)).toEqual(['fat-module', 'fat-module']);
		expect(findings[0].message).toContain('fe:ui has 57 files and 9 module dependencies (allowed 56 and 15)');
		expect(findings[1].message).toContain('be:services/x has 3 files and 16 module dependencies (allowed 30 and 15)');
	});

	it('zählt eine grössere Grenze, eine neue Datei, ein neues Modul oder eine neue Composition Root als Lockerung', () => {
		const looser = { ...ratchet, fat: { files: { ...fat.files, 'a.ts': 500 }, modules: { 'fe:ui': { files: 57, ce: 9 }, 'fe:x': { files: 31, ce: 1 } }, roots: [...fat.roots, { module: 'fe:y', reason: 'r' }] } };
		expect(loosened(looser, r).map((f) => f.message.split(' The')[0])).toEqual([
			'tools/fitness/ratchet.json: fat.files.a.ts was added with 500 lines.',
			'tools/fitness/ratchet.json: fat.modules.fe:ui rose to 57 files and 9 module dependencies.',
			'tools/fitness/ratchet.json: fat.modules.fe:x was added with 31 files and 1 module dependencies.',
			'tools/fitness/ratchet.json: fat.roots.fe:y was added.'
		]);
		expect(loosened(r, looser)).toEqual([]);
	});

	it('zählt eine gelöschte Liste fat als Lockerung, damit die Prüfung nicht still ausfällt', () => {
		expect(loosened({ ...ratchet, fat: undefined }, r).map((f) => f.message.split(' The')[0])).toEqual(['tools/fitness/ratchet.json: fat was removed; keep it, so the check stays on.']);
	});

	it('misst fette Dateien und Module wie der Strukturbericht, ein Modul ohne Code nie', () => {
		const files = [
			...Array.from({ length: 31 }, (_, i) => ({ path: `src/lib/ui/C${i}.svelte`, kind: 'prod', module: 'fe:ui', loc: i ? '10' : '401' })),
			...Array.from({ length: 42 }, (_, i) => ({ path: `backend/drizzle/${i}.sql`, kind: 'prod', module: 'db:migrations', loc: '0' }))
		];
		const read = (name: string) => (name === 'files.csv' ? files : []);
		expect(structureItems(read).fat).toEqual({ files: [{ path: 'src/lib/ui/C0.svelte', lines: 401 }], modules: [{ module: 'fe:ui', files: 31, ce: 0 }] });
	});

	it('senkt die Grenzen auf die gemessenen Werte und streicht, was nicht mehr fett ist', () => {
		const m = measured([{ path: 'backend/src/services/pdf.service.ts', lines: 1200 }], [{ module: 'be:app', files: 1, ce: 26 }]);
		expect(tighten(m, r).fat).toEqual({ files: { 'backend/src/services/pdf.service.ts': 1200 }, modules: {}, roots: fat.roots });
	});

	it('senkt mit --base nur die Grenzen der Dateien und Module, die der Branch ändert (#1411)', () => {
		const m = measured([{ path: 'backend/src/services/pdf.service.ts', lines: 1200 }], [{ module: 'fe:ui', files: 50, ce: 8 }]);
		expect(tighten(m, r, ['src/lib/ui/Button.svelte']).fat).toEqual({ files: fat.files, modules: { 'fe:ui': { files: 50, ce: 8 } }, roots: fat.roots });
		expect(tighten(measured([], []), r, ['backend/src/services/pdf.service.ts']).fat).toEqual({ files: {}, modules: fat.modules, roots: fat.roots });
	});
});

describe('Abhängigkeiten gegen die Stabilität', () => {
	const listed = { from: 'be:middleware', to: 'be:services/local-account', reason: 'r', scenario: 'Ä1' };
	const r: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, unstableDependencies: [listed] } };
	const m = (unstable: { from: string; to: string; gap: number }[]): Measured => ({ ...clean, unstable });

	it('meldet eine neue Abhängigkeit zu einem instabileren Modul und lässt eine gelistete', () => {
		const findings = judge(m([{ from: 'be:middleware', to: 'be:services/local-account', gap: 0.34 }, { from: 'fe:lib/utils', to: 'fe:lib/stores', gap: 0.3 }]), r);
		expect(findings.map((f) => f.check)).toEqual(['unstable-dependency']);
		expect(findings[0].message).toContain('fe:lib/utils uses fe:lib/stores, whose instability I is 0.3 higher');
	});

	it('hält die Liste wie die anderen Ausnahmen und streicht, was der Code nicht mehr hat', () => {
		const longer: Ratchet = { ...r, exceptions: { ...r.exceptions, unstableDependencies: [listed, { ...listed, from: 'x' }] } };
		expect(loosened(longer, r).map((f) => f.message.split(' The')[0])).toEqual(['tools/fitness/ratchet.json: exceptions.unstableDependencies grew from 1 to 2.']);
		expect(tighten(m([]), r).exceptions.unstableDependencies).toEqual([]);
		expect(tighten(m([{ from: 'be:middleware', to: 'be:services/local-account', gap: 0.34 }]), r).exceptions.unstableDependencies).toEqual([listed]);
	});
});

describe('Strukturkennzahlen pro Pull Request (#1272)', () => {
	const LABEL: Record<string, string> = { xs: 'XS: excess (fat and tangles) in % of code lines', health: 'fallow health score (A)', duplication: 'Duplication in %' };
	const kpis = (values: Record<string, number>): Kpi[] => Object.entries(values).map(([key, value]) => ({ key, label: LABEL[key], value, light: 'green' }));
	const base = { kpis: kpis({ xs: 4, health: 87 }), maintainability: { 'src/lib/a.ts': 90 } };

	it('meldet eine geänderte Datei, deren Wartbarkeit um mehr als 1 Punkt sinkt, als Fehler (#1396)', () => {
		const head = { ...base, maintainability: { 'src/lib/a.ts': 88.5 } };
		const findings = structureFindings(base, head, { changed: [['src/lib/a.ts', 'src/lib/a.ts']], added: [] }, ratchet);
		expect(findings.map((f) => [f.check, f.hint])).toEqual([['structure-maintainability', undefined]]);
		expect(findings[0].message).toContain('src/lib/a.ts: maintainability 90 → 88.5');
	});

	it('meldet einen Rückgang um höchstens 1 Punkt nur als Hinweis (#1396)', () => {
		const head = { ...base, maintainability: { 'src/lib/a.ts': 89.5, 'src/lib/e.ts': 86.1 } };
		const findings = structureFindings({ ...base, maintainability: { 'src/lib/a.ts': 90, 'src/lib/e.ts': 87.1 } }, head, { changed: [['src/lib/a.ts', 'src/lib/a.ts'], ['src/lib/e.ts', 'src/lib/e.ts']], added: [] }, ratchet);
		expect(findings.map((f) => [f.check, f.hint])).toEqual([
			['structure-maintainability', true],
			['structure-maintainability', true]
		]);
		expect(findings[0].message).toContain('src/lib/a.ts: maintainability 90 → 89.5');
	});

	// #1607, 1: the message names value, limit and the file's complex functions, and says not to split the file (#1411)
	it('nennt Wert, Grenze und die komplexen Funktionen der Datei und rät, Verzweigungen zu kürzen statt die Datei zu teilen', () => {
		const head = { ...base, maintainability: { 'src/lib/a.ts': 87 }, functions: { 'src/lib/a.ts': ['save (line 12, cyclomatic 22, cognitive 30)'] } };
		const [finding] = structureFindings(base, head, { changed: [['src/lib/a.ts', 'src/lib/a.ts']], added: [] }, ratchet);
		expect(finding.message).toContain('src/lib/a.ts: maintainability 90 → 87 (at least 89 needed');
		expect(finding.message).toContain('save (line 12, cyclomatic 22, cognitive 30)');
		expect(finding.message).toContain('cut branches');
		expect(finding.message).toContain('never split a file for the score (#1411)');
		expect(finding.message).not.toContain('split long or deeply nested functions');
	});

	// #1607, 1: fallow's index subtracts min(4·ln(fan-out + 1), 15); a drop that new imports alone explain does not block
	it('meldet einen Rückgang, den nur neue Importe erklären, als Hinweis, einen aus mehr Verzweigungen als Fehler', () => {
		const was = { ...base, maintainability: { 'src/lib/a.ts': 90 }, fanOut: { 'src/lib/a.ts': 2 } };
		const imports = { ...base, maintainability: { 'src/lib/a.ts': 87.2 }, fanOut: { 'src/lib/a.ts': 6 } };
		const files = { changed: [['src/lib/a.ts', 'src/lib/a.ts']] as [string, string][], added: [] };
		expect(structureFindings(was, imports, files, ratchet).map((f) => [f.check, f.hint])).toEqual([['structure-maintainability', true]]);
		const branches = { ...imports, maintainability: { 'src/lib/a.ts': 85 } };
		expect(structureFindings(was, branches, files, ratchet).map((f) => [f.check, f.hint])).toEqual([['structure-maintainability', undefined]]);
	});

	it('meldet einen sinkenden Health-Score und ein steigendes XS, andere Kennzahlen nicht', () => {
		const head = { ...base, kpis: kpis({ xs: 4.1, health: 86.9, duplication: 9 }) };
		const findings = structureFindings({ ...base, kpis: kpis({ xs: 4, health: 87, duplication: 1 }) }, head, { changed: [], added: [] }, ratchet);
		expect(findings.map((f) => f.message.split(' Fix')[0])).toEqual(['Ä1: the fallow health score drops from 87 to 86.9.', 'Ä1: XS (excess of fat and tangled code, in % of code lines) rises from 4 to 4.1.']);
	});

	// #1533 (decided 2026-12-05): the coupling penalty follows the fan-in p95 of all files, which the files of main move
	it('lässt einen Rückgang des Health-Scores durch, der nur aus der Kopplung kommt, und meldet jeden anderen', () => {
		const penalties = { dead_exports: 0.1, coupling: 2.3, unit_size: 10 };
		const was = { ...base, kpis: kpis({ xs: 4, health: 86.9 }), penalties };
		const coupling = { ...base, kpis: kpis({ xs: 4, health: 86.7 }), penalties: { ...penalties, coupling: 2.5 } };
		expect(structureFindings(was, coupling, { changed: [], added: [] }, ratchet)).toEqual([]);
		const other = { ...base, kpis: kpis({ xs: 4, health: 86.6 }), penalties: { ...penalties, coupling: 2.5, dead_exports: 0.2 } };
		expect(structureFindings(was, other, { changed: [], added: [] }, ratchet).map((f) => f.check)).toEqual(['structure-health']);
	});

	it('verlangt von einer neuen Datei die grüne Wartbarkeit, ausser sie steht mit Grund in der Ausnahmeliste', () => {
		const head = { ...base, maintainability: { 'src/lib/b.ts': 84.9, 'src/lib/c.ts': 85, 'src/lib/d.ts': 70 } };
		const r: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, newFiles: [{ path: 'src/lib/d.ts', reason: 'r', scenario: 'Ä1' }] } };
		const findings = structureFindings(base, head, { changed: [], added: ['src/lib/b.ts', 'src/lib/c.ts', 'src/lib/d.ts'] }, r);
		expect(findings.map((f) => f.check)).toEqual(['structure-new-file']);
		expect(findings[0].message).toContain('the new file src/lib/b.ts has maintainability 84.9 (green from 85');
	});

	it('zeigt jede Kennzahl als Basis → Pull Request und markiert, was rot macht', () => {
		const head = { kpis: kpis({ xs: 5, health: 87, duplication: 2 }), maintainability: {} };
		expect(structureTable({ ...base, kpis: kpis({ xs: 4, health: 87, duplication: 1 }) }, head).split('\n')).toEqual([
			'| Indicator | Base | Pull request |',
			'|---|---|---|',
			'| XS: excess (fat and tangles) in % of code lines | 4 | 5 (red) |',
			'| fallow health score (A) | 87 | 87 |',
			'| Duplication in % | 1 | 2 (hint) |'
		]);
	});

	it('liest geänderte, umbenannte und neue Dateien aus git diff --name-status, gelöschte nicht', () => {
		expect(fileChanges('M\tsrc/a.ts\nR087\tsrc/b.ts\tsrc/c.ts\nA\tsrc/d.ts\nD\tsrc/e.ts\n')).toEqual({
			changed: [
				['src/a.ts', 'src/a.ts'],
				['src/b.ts', 'src/c.ts']
			],
			added: ['src/d.ts']
		});
	});

	it('behält die Ausnahmeliste neuer Dateien beim Verschärfen', () => {
		const listed: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, newFiles: [{ path: 'src/lib/d.ts', reason: 'r', scenario: 'Ä1' }] } };
		expect(tighten(clean, listed).exceptions.newFiles).toEqual(listed.exceptions.newFiles);
	});

	it('erlaubt einen neuen Eintrag nur für eine Datei, die der Pull Request hinzufügt', () => {
		const r: Ratchet = { ...ratchet, exceptions: { ...ratchet.exceptions, newFiles: [] } };
		const entry = (path: string) => ({ path, reason: 'r', scenario: 'Ä1' });
		const longer: Ratchet = { ...r, exceptions: { ...r.exceptions, newFiles: [entry('src/lib/new.ts'), entry('src/lib/old.ts'), entry('src/lib/typo.ts')] } };
		expect(loosened(longer, r, (path) => path === 'src/lib/new.ts').map((f) => f.message.split(' The')[0])).toEqual([
			'tools/fitness/ratchet.json: exceptions.newFiles lists src/lib/old.ts, which this pull request does not add; only a file it adds may be listed.',
			'tools/fitness/ratchet.json: exceptions.newFiles lists src/lib/typo.ts, which this pull request does not add; only a file it adds may be listed.'
		]);
		expect(loosened(ratchet, r).map((f) => f.message.split(' The')[0])).toEqual(['tools/fitness/ratchet.json: exceptions.newFiles was removed; keep it, empty, so it cannot come back with entries unseen.']);
	});
});

// workflow-rules-review-2026-11-07.md, 2: the commit hook (.claude/hooks/fitness-gate.sh) and a reader grep this line
describe('Abschluss des Laufs', () => {
	it('endet mit einer Zeile, die Fehler und Warnungen zählt', () => {
		const run = spawnSync('bun', [fileURLToPath(new URL('./fitness.ts', import.meta.url))], { encoding: 'utf8', timeout: 120_000 });
		expect(run.stdout.trimEnd().split('\n').at(-1)).toMatch(/^Fitness: \d+ errors, \d+ warnings$/);
	});

	it('senkt mit --update die Grenze einer Datei, die erst im Arbeitsbaum kürzer ist, und keine andere (#1411)', () => {
		const root = fileURLToPath(new URL('../..', import.meta.url));
		const tree = mkdtempSync(join(tmpdir(), 'fitness-update-'));
		const git = (...args: string[]) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });
		git('worktree', 'add', '--detach', tree, 'HEAD');
		try {
			copyFileSync(join(root, 'tools/fitness/fitness.ts'), join(tree, 'tools/fitness/fitness.ts'));
			symlinkSync(join(root, 'node_modules'), join(tree, 'node_modules'));
			const routes = join(tree, 'backend/src/routes/statements.ts');
			writeFileSync(routes, readFileSync(routes, 'utf8').split('\n').slice(0, 500).join('\n'));
			const before: Ratchet = JSON.parse(readFileSync(join(tree, 'tools/fitness/ratchet.json'), 'utf8'));
			spawnSync('bun', ['tools/fitness/fitness.ts', '--base', 'HEAD', '--update'], { cwd: tree, encoding: 'utf8', timeout: 120_000 });
			const after: Ratchet = JSON.parse(readFileSync(join(tree, 'tools/fitness/ratchet.json'), 'utf8'));
			expect(after.fat!.files['backend/src/routes/statements.ts']).toBeLessThan(before.fat!.files['backend/src/routes/statements.ts']);
			expect({ ...after.fat!.files, 'backend/src/routes/statements.ts': 0 }).toEqual({ ...before.fat!.files, 'backend/src/routes/statements.ts': 0 });
		} finally {
			git('worktree', 'remove', '--force', tree);
		}
	}, 120_000);

	it('verweigert --update ohne --base, damit es keine Grenze einer Datei senkt, die der Branch nicht ändert (#1411)', () => {
		const run = spawnSync('bun', [fileURLToPath(new URL('./fitness.ts', import.meta.url)), '--update'], { encoding: 'utf8', timeout: 120_000 });
		expect(run.status).toBe(1);
		expect(run.stdout).toContain('--update needs --base origin/main');
	});
});
