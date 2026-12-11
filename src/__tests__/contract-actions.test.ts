import { describe, it, expect } from 'vitest';
import { runAction } from './helpers/action';
import { actions, load } from '../routes/contracts/[id]/+page.server';
import { load as listLoad } from '../routes/contracts/+page.server';
import { localToday } from '../lib/contract-status';
import refused from '../../tests/contracts/contract-end-refused.json';
import advanceDayInvalid from '../../tests/contracts/contract-advance-day-invalid.json';
import draftNotAffected from '../../tests/contracts/contract-draft-not-affected.json';
import contractList from '../../tests/contracts/contracts.json';
import contractDetail from '../../tests/contracts/contract.json';
import endPast from '../../tests/contracts/contract-end-past.json';
import endBeforeStart from '../../tests/contracts/contract-end-before-start.json';
import apartmentDiscontinued from '../../tests/contracts/contract-apartment-discontinued.json';
import deleteStarted from '../../tests/contracts/contract-delete-started.json';
import endAdvanceRefused from '../../tests/contracts/contract-end-advance-refused.json';
import advanceDeleteRefused from '../../tests/contracts/contract-advance-delete-refused.json';
import category from '../../tests/contracts/category.json';
import periodStatements from '../../tests/contracts/period-statements.json';
import contractHasStatements from '../../tests/contracts/contract-delete-refused.json';
import contractMissing from '../../tests/contracts/contract-missing-statements.json';
import { overLimit, page as listPage } from './helpers/paged-list';
import contractsMissing from '../../tests/contracts/contracts-missing-statements.json';

// the id of a statement is a UUID (#1496)
const DRAFT = '00000000-0000-4000-8000-000000000001';

describe('Vertragsstatus', () => {
	it('gibt dem Detail den Tag des Servers mit', async () => {
		const urls: string[] = [];
		const fetch = (async (url: string) => {
			urls.push(url);
			if (url.endsWith('/missing-statements')) return Response.json([]);
			return Response.json({
				id: 'c1',
				tenant: contractDetail.tenant,
				contracts: [],
				buildings: [],
				apartments: []
			});
		}) as typeof globalThis.fetch;

		await listLoad({ url: new URL('http://localhost/contracts?status=future'), fetch } as never);
		const detail = (await load({ params: { id: 'c1' }, fetch } as never)) as { today: string };

		expect(detail.today).toBe(localToday());
		expect(urls[0]).toContain('status=future');
	});

	// the backend refuses a status it does not know: the list leaves such a filter out
	it.each(['offen', 'toString'])(
		'gibt den unbekannten Status %s nicht ans Backend weiter',
		async (status) => {
			const urls: string[] = [];
			const fetch = (async (url: string) => {
				urls.push(url);
				return Response.json(
					url.endsWith('/missing-statements')
						? []
						: { contracts: [], buildings: [], apartments: [] }
				);
			}) as typeof globalThis.fetch;

			await listLoad({
				url: new URL(`http://localhost/contracts?status=${status}`),
				fetch
			} as never);

			expect(urls[0]).not.toContain('status=');
		}
	);

	// #815: the backend decides the Vertragsstatus by the Swiss day; list and page pass it on
	it('gibt Liste und Detail den Vertragsstatus des Backends weiter', async () => {
		const [listed] = contractList.contracts;
		const fetch = (async (url: string) => {
			if (url.endsWith('/missing-statements')) return Response.json([]);
			if (url.includes('/contracts?'))
				return Response.json({ ...contractList, contracts: [{ ...listed, status: 'future' }] });
			if (url.includes('/contracts/c1'))
				return Response.json({ ...contractDetail, status: 'ended' });
			return Response.json({ data: [] });
		}) as typeof globalThis.fetch;

		const list = (await listLoad({
			url: new URL('http://localhost/contracts'),
			fetch
		} as never)) as { contracts: { status: string }[] };
		const detail = (await load({ params: { id: 'c1' }, fetch } as never)) as {
			contract: { status: string };
		};

		expect(list.contracts[0].status).toBe('future');
		expect(detail.contract.status).toBe('ended');
	});

	// J-1: die Liste nennt eine Kündigung wie die Detailseite, nicht «befristet»
	it('gibt der Liste weiter, ob ein Mietvertrag gekündigt ist', async () => {
		const fetch = (async () => Response.json(contractList)) as unknown as typeof globalThis.fetch;

		const list = (await listLoad({
			url: new URL('http://localhost/contracts'),
			fetch
		} as never)) as {
			contracts: { terminated?: boolean }[];
		};

		expect(list.contracts[0].terminated).toBe(true);
	});
});

// Review K-1, A-5, A-6: what the page asks after an end the backend decides by the Swiss day (#788); the page shows it
describe('Nächste Schritte und abgelaufener befristeter Mietvertrag', () => {
	const backend = (contract: Record<string, unknown>) =>
		(async (url: string) => {
			if (url.includes('/config') || url.includes('/statements?'))
				return Response.json({ data: [] });
			if (url.endsWith('/missing-statements')) return Response.json([]);
			return Response.json({ ...contractDetail, ...contract });
		}) as typeof globalThis.fetch;
	const page = async (contract: Record<string, unknown>) =>
		(await load({ params: { id: 'c1' }, fetch: backend(contract) } as never)) as {
			nextSteps: { successor: boolean; ended: boolean } | null;
			fixedTermCheck: boolean;
		};

	it('zeigt die nächsten Schritte, die das Backend nennt', async () => {
		const { nextSteps } = await page({ nextSteps: { successor: true, ended: false } });
		expect(nextSteps).toEqual({ successor: true, ended: false });
		expect((await page({ nextSteps: null })).nextSteps).toBeNull();
	});

	it('fragt nach dem Auszug, wenn das Backend es verlangt', async () => {
		// the page derives nothing from the dates: only the backend's answer counts
		expect((await page({ fixedTermCheck: true })).fixedTermCheck).toBe(true);
		const expired = { endDate: '2025-12-31', terminated: false, movedOut: false };
		expect((await page({ ...expired, fixedTermCheck: false })).fixedTermCheck).toBe(false);
	});

	// #664: the move-out the backend names, once due with its way into the wizard for that period of the building
	it('nennt den Auszug und führt zur fälligen Schlussabrechnung', async () => {
		const { moveOut } = (await page({})) as unknown as { moveOut: unknown };
		const { start, end } = contractDetail.moveOut.period;
		expect(moveOut).toEqual({
			...contractDetail.moveOut,
			href: `/statements/generate?building=${contractDetail.building.id}&start=${start}&end=${end}`
		});
		// code review 664-1 C-2: a period only outside Dwello has no way into the wizard, the run refuses it
		const outside = { ...contractDetail.moveOut, outside: true };
		expect(((await page({ moveOut: outside })) as unknown as { moveOut: unknown }).moveOut).toEqual(
			{ ...outside, href: null }
		);
		const pending = { ...contractDetail.moveOut, due: false };
		expect(((await page({ moveOut: pending })) as unknown as { moveOut: unknown }).moveOut).toEqual(
			{ ...pending, href: null }
		);
		expect(((await page({ moveOut: null })) as unknown as { moveOut: unknown }).moveOut).toBeNull();
	});
});

// A-10, #142: Mietstage in abgelaufenen Abrechnungsperioden ohne Abrechnung; the backend decides them and their way
// into the wizard (H-28, backend/src/__tests__/accounting-period.test.ts), the page links each
describe('Fehlende Abrechnungen am Mietvertrag', () => {
	const statementOf = (contractId: string, y: number) => ({
		...periodStatements.data[0],
		contractId,
		periodStart: `${y}-01-01`,
		periodEnd: `${y}-12-31`
	});
	// backend answers as checked against the real API (tests/contracts)
	const backend = (
		statements: ReturnType<typeof statementOf>[],
		missing: Response = Response.json(contractMissing)
	) =>
		(async (url: string) => {
			if (url.endsWith('/c1/missing-statements')) return missing;
			if (url.includes('/statements?')) {
				const contractId = new URL(url).searchParams.get('contractId');
				const data = statements.filter((s) => !contractId || s.contractId === contractId);
				return Response.json({ data: listPage(url, data), total: data.length });
			}
			return Response.json({ ...contractDetail, endDate: null, terminated: false });
		}) as typeof globalThis.fetch;
	const missingOf = async (fetch: typeof globalThis.fetch) =>
		((await load({ params: { id: 'c1' }, fetch } as never)) as { missingStatements: unknown })
			.missingStatements;
	const building = contractDetail.building.id;

	// each period leads into the wizard and to the building's invoices of that period (#211, #454); one to bill outside
	// Dwello has no way into the wizard (code review 1088-3 C-9)
	it('führt jede fehlende Periode in den Assistenten und zu den Rechnungen ihrer Periode', async () => {
		expect(await missingOf(backend([]))).toEqual(
			contractMissing.map(({ start, end, outside }) => ({
				start,
				end,
				href: outside ? null : `/statements/generate?building=${building}&start=${start}&end=${end}`,
				invoices: {
					href: `/invoices?building=${building}&periodStart=${start}&periodEnd=${end}`,
					label: `Rechnungen ${start.slice(0, 4)} ansehen`
				}
			}))
		);
	});

	// code review 199-1 C-6: better no hint than a wrong one
	it('nennt nichts, wenn das Backend die fehlenden Abrechnungen nicht liefert', async () => {
		expect(await missingOf(backend([], new Response(null, { status: 500 })))).toEqual([]);
	});

	// #116: the delete dialog names them, a Mietvertrag they bill is not deleted
	it('nennt die Abrechnungen des Mietvertrags', async () => {
		const lastYear = new Date().getFullYear() - 1;
		const statements = [statementOf('c1', lastYear - 1), statementOf('c0', lastYear)];
		const data = (await load({ params: { id: 'c1' }, fetch: backend(statements) } as never)) as {
			billedBy: unknown;
		};
		expect(data.billedBy).toEqual([
			{
				id: periodStatements.data[0].id,
				statementNumber: periodStatements.data[0].statementNumber,
				status: 'paid'
			}
		]);
	});

	// #1337: the statement history grows every year; the dialog names every one, also above 1000
	it('nennt alle 1001 Abrechnungen des Mietvertrags', async () => {
		const statements = overLimit((i) => statementOf('c1', 1000 + i));
		const data = (await load({ params: { id: 'c1' }, fetch: backend(statements) } as never)) as {
			billedBy: unknown[];
		};
		expect(data.billedBy).toHaveLength(1001);
	});

	// Review C-1: unbekannt ist nicht «keine»
	it('lässt die Abrechnungen offen, wenn sie nicht geladen werden können', async () => {
		const answer = backend([]);
		const fetch = (async (url: string) =>
			url.includes('/statements?')
				? new Response(null, { status: 500 })
				: answer(url)) as typeof globalThis.fetch;
		const data = (await load({ params: { id: 'c1' }, fetch } as never)) as { billedBy: unknown };
		expect(data.billedBy).toBeNull();
	});

	// #211: the list marks each contract with the same rule, without opening it
	const listed = async (missing: Response) => {
		const fetch = (async (url: string) =>
			url.endsWith('/contracts/missing-statements')
				? missing
				: Response.json(contractList)) as typeof globalThis.fetch;
		const list = (await listLoad({
			url: new URL('http://localhost/contracts'),
			fetch
		} as never)) as {
			contracts: { missingStatement?: boolean }[];
		};
		return list.contracts[0].missingStatement;
	};
	const ofFirst = (ranges: unknown[]) => Response.json({ [contractList.contracts[0].id]: ranges });

	it('kennzeichnet in der Liste einen Mietvertrag mit fehlender Abrechnung', async () => {
		expect(await listed(ofFirst(contractsMissing.c1))).toBe(true);
	});

	it('kennzeichnet in der Liste keinen Mietvertrag ohne fehlende Abrechnung', async () => {
		expect(await listed(ofFirst([]))).toBe(false);
	});

	// better no mark than a wrong one
	it('kennzeichnet nichts, wenn die fehlenden Abrechnungen nicht geladen werden können', async () => {
		expect(await listed(new Response(null, { status: 500 }))).toBe(false);
	});
});

describe('Mietvertrag beenden', () => {
	// den Vertragsbeginn liest die Aktion beim Backend, nicht aus dem Formular
	it('setzt das Vertragsende im Backend auf den eingegebenen Tag', async () => {
		const { calls, result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2099-12-31' },
			{ startDate: '2024-04-01' }
		);
		await result;

		expect(calls).toEqual([
			{ method: undefined, url: 'http://localhost:3001/api/v1/contracts/c1', body: undefined },
			{
				method: 'PUT',
				url: 'http://localhost:3001/api/v1/contracts/c1',
				body: { endDate: '2099-12-31', terminated: true }
			}
		]);
	});

	// review 464-2 C-11: a later Akonto refuses the end; the dialog says which and what to do
	it('nennt das spätere Akonto, wenn es das Vertragsende ablehnt', async () => {
		const { result } = runAction(actions.end, 'c1', 200, { endDate: '2098-12-31' }, { startDate: '2024-04-01' }, {
			status: 400,
			answer: endAdvanceRefused
		});

		expect(await result).toMatchObject({
			status: 400,
			data: {
				endError: 'Ab 01.01.2099 gilt ein anderes Akonto. Löschen Sie zuerst dieses Akonto, oder wählen Sie ein späteres Vertragsende.'
			}
		});
	});

	// A-3 (#112): der Tag, an dem die Kündigung eingegangen ist, wird mit dem Vertragsende gespeichert
	it('speichert den Eingang der Kündigung mit dem Vertragsende', async () => {
		const { calls, result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2099-12-31', noticeReceivedOn: '2099-09-15' },
			{ startDate: '2024-04-01' }
		);
		await result;

		expect(calls.filter((call) => call.method === 'PUT')).toEqual([
			{
				method: 'PUT',
				url: 'http://localhost:3001/api/v1/contracts/c1',
				body: { endDate: '2099-12-31', terminated: true, noticeReceivedOn: '2099-09-15' }
			}
		]);
	});

	// #1148: eine Aufhebungsvereinbarung ist keine Kündigung
	it('speichert eine Aufhebungsvereinbarung mit dem Vertragsende', async () => {
		const { calls, result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2099-12-31', byAgreement: 'on' },
			{ startDate: '2024-04-01' }
		);
		await result;

		expect(calls.filter((call) => call.method === 'PUT')).toEqual([
			{
				method: 'PUT',
				url: 'http://localhost:3001/api/v1/contracts/c1',
				body: { endDate: '2099-12-31', terminated: true, byAgreement: true }
			}
		]);
	});

	// ein nachträglich erfasster Kündigungstermin braucht die Bestätigung seiner Folge; ob er vor heute liegt, entscheidet
	// das Backend (#788), die Aktion zeigt seine Ablehnung (ein Formular ohne JavaScript)
	it('zeigt die Ablehnung eines unbestätigten Vertragsendes vor heute', async () => {
		const { calls, result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2025-03-31' },
			{ startDate: '2024-04-01' },
			{ status: 400, answer: endPast }
		);

		expect(await result).toMatchObject({
			status: 400,
			data: {
				endError:
					'Bitte bestätigen Sie, dass der Mietvertrag am 31.03.2025 endete, oder korrigieren Sie das Vertragsende.'
			}
		});
		expect(calls.filter((call) => call.method === 'PUT')).toHaveLength(1);
	});

	it('setzt ein bestätigtes Vertragsende vor heute', async () => {
		const { calls, result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2025-03-31', pastConfirmed: 'on' },
			{ startDate: '2024-04-01' }
		);
		await result;

		expect(calls.filter((call) => call.method === 'PUT')).toEqual([
			{
				method: 'PUT',
				url: 'http://localhost:3001/api/v1/contracts/c1',
				body: { endDate: '2025-03-31', terminated: true, confirmPastEnd: true }
			}
		]);
	});

	// eine gespeicherte Nebenkostenabrechnung enthält schon Mietstage nach dem neuen Ende: das Backend lehnt ab
	it('sagt bei einem Entwurf, der schon Mietstage nach dem Tag enthält, was zu tun ist', async () => {
		const { result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2025-03-31', pastConfirmed: 'on' },
			{ startDate: '2024-04-01' },
			{ status: 409, answer: refused }
		);

		expect(await result).toMatchObject({
			status: 409,
			data: {
				endError:
					'Die Nebenkostenabrechnung NK-2025-0003 (Entwurf) wurde mit den bisherigen Vertragsdaten berechnet. Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen.',
				// A-10: der Dialog verlinkt die genannten Abrechnungen, für den abgelehnten Tag
				refused: refused.statements,
				refusedDay: '2025-03-31'
			}
		});
	});

	// eine andere Ablehnung ohne Abrechnungen zeigt eine Meldung, keine Fehlerseite
	it('meldet eine Ablehnung ohne Abrechnungen im Dialog', async () => {
		const { result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2099-12-31' },
			{ startDate: '2024-04-01' },
			{ status: 409, answer: 'kein JSON' }
		);

		expect(await result).toMatchObject({
			status: 409,
			data: { endError: 'Mietvertrag konnte nicht beendet werden.' }
		});
	});

	// aus einem alten Fenster: ein schon gesetztes Vertragsende ändert man unter «Bearbeiten»
	it('überschreibt kein schon gesetztes Vertragsende', async () => {
		const { calls, result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2099-12-31' },
			{ startDate: '2024-04-01', endDate: '2026-12-31' }
		);

		expect(await result).toMatchObject({
			status: 409,
			data: {
				endError: 'Der Mietvertrag hat schon ein Vertragsende. Ändern Sie es unter «Bearbeiten».'
			}
		});
		expect(calls.filter((call) => call.method === 'PUT')).toEqual([]);
	});

	it('meldet, wenn der Mietvertrag nicht geladen werden kann', async () => {
		const { calls, result } = runAction(actions.end, 'c1', 404, { endDate: '2099-12-31' });

		expect(await result).toMatchObject({
			status: 404,
			data: { endError: 'Mietvertrag konnte nicht beendet werden.' }
		});
		expect(calls.filter((call) => call.method === 'PUT')).toEqual([]);
	});

	// review p5b C-3: a form sent without a real day (without JavaScript) gets the dialog's own hint, nothing is sent
	it('verlangt ein Vertragsende, ohne den Mietvertrag zu ändern', async () => {
		const { calls, result } = runAction(actions.end, 'c1', 200, { endDate: '' }, { startDate: '2024-04-01' });

		expect(await result).toMatchObject({
			status: 400,
			data: { endError: expect.stringContaining('Bitte geben Sie das Vertragsende ein') }
		});
		expect(calls).toEqual([]);
	});

	it('zeigt die Ablehnung eines Vertragsendes vor dem Vertragsbeginn', async () => {
		const { calls, result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2099-10-31' },
			{ startDate: '2099-11-01' },
			{ status: 400, answer: endBeforeStart }
		);

		expect(await result).toMatchObject({
			status: 400,
			data: { endError: 'Das Vertragsende kann nicht vor dem Vertragsbeginn am 01.11.2099 liegen.' }
		});
		// the backend decides it, the action does not compare the dates itself
		expect(calls.filter((call) => call.method === 'PUT')).toHaveLength(1);
	});
});

// #1284 (Code-Review 1284-2 C-1): the apartment no longer exists from a day after the new Vertragsende
describe('Vertragsende einer aufgehobenen Wohnung', () => {
	it('nennt den Tag, an dem der Mietvertrag spätestens enden muss', async () => {
		const { result } = runAction(
			actions.end,
			'c1',
			200,
			{ endDate: '2099-12-31' },
			{ startDate: '2020-01-01' },
			{ status: 400, answer: apartmentDiscontinued }
		);

		expect(await result).toMatchObject({
			status: 400,
			data: {
				endError:
					'Die Wohnung 4.01 gibt es ab 01.07.2099 nicht mehr. Ein Mietvertrag dieser Wohnung muss spätestens am 30.06.2099 enden. Stimmt der Tag nicht, ändern Sie ihn bei der Wohnung unter «Bearbeiten».'
			}
		});
	});
});

// A-10: der einzige Entwurf wird gelöscht, der Mietvertrag beendet, danach geht es in den Assistenten
describe('Entwurf löschen und Mietvertrag beenden', () => {
	type Call = { method?: string; url: string; body?: unknown };
	function run(
		fields: Record<string, string>,
		statement: Record<string, unknown>,
		put = 200,
		answer: unknown = {}
	) {
		const calls: Call[] = [];
		const fetch = (async (url: string, init?: RequestInit) => {
			calls.push({ method: init?.method, url, body: init?.body && JSON.parse(String(init.body)) });
			if (url.includes('/statements/')) {
				return init?.method === 'DELETE'
					? new Response(null, { status: 204 })
					: Response.json(statement);
			}
			if (init?.method === 'PUT') return Response.json(answer, { status: put });
			return Response.json({ startDate: '2024-04-01', endDate: null });
		}) as typeof globalThis.fetch;
		const form = new FormData();
		for (const [name, value] of Object.entries(fields)) form.append(name, value);
		const request = new Request('http://localhost:3000', { method: 'POST', body: form });
		const result = (actions.endDeletingDraft as (event: never) => Promise<unknown>)({
			params: { id: 'c1' },
			fetch,
			request
		} as never);
		return { calls, result };
	}
	const draft = {
		id: DRAFT,
		contractId: 'c1',
		status: 'draft',
		periodStart: '2025-01-01',
		periodEnd: '2025-12-31',
		building: { id: 'b1' }
	};
	const fields = { endDate: '2025-03-31', pastConfirmed: 'on', statementId: DRAFT };

	// #141: one request, so the backend keeps the draft when it refuses the end
	it('löscht den Entwurf mit dem Beenden in einem Schritt und öffnet den Assistenten', async () => {
		const { calls, result } = run(fields, draft);

		await expect(result).rejects.toMatchObject({
			status: 303,
			location: '/statements/generate?building=b1&start=2025-01-01&end=2025-12-31'
		});
		expect(calls.filter((call) => call.method).map((c) => [c.method, c.url, c.body])).toEqual([
			[
				'PUT',
				'http://localhost:3001/api/v1/contracts/c1',
				{ endDate: '2025-03-31', terminated: true, confirmPastEnd: true, deleteDraft: DRAFT }
			]
		]);
	});

	// der Mietvertrag ist nicht beendet: kein Assistent, die Ablehnung bleibt im Dialog
	it('öffnet den Assistenten nicht, wenn das Beenden danach abgelehnt wird', async () => {
		const { result } = run(fields, draft, 500);

		expect(await result).toMatchObject({
			status: 500,
			data: { endError: 'Mietvertrag konnte nicht beendet werden.' }
		});
	});

	// aus einem alten Fenster oder einem fremden Formular: ob der Entwurf zu diesem Mietvertrag gehört und noch ein
	// Entwurf ist, entscheidet das Backend (H-28, #717); seine Ablehnung bleibt im Dialog, kein Assistent
	it('lässt das Backend entscheiden, ob es den genannten Entwurf löscht', async () => {
		const { calls, result } = run(fields, { ...draft, contractId: 'c2' }, 400, draftNotAffected);

		expect(await result).toMatchObject({
			status: 400,
			data: { endError: 'Mietvertrag konnte nicht beendet werden.' }
		});
		expect(calls.filter((call) => call.method === 'PUT')).toHaveLength(1);
	});

	// the backend asks for the confirmation (#788) and keeps the draft when it refuses
	it('verlangt auch hier die Bestätigung eines vergangenen Vertragsendes', async () => {
		const { result } = run({ endDate: '2025-03-31', statementId: DRAFT }, draft, 400, endPast);
		expect(await result).toMatchObject({
			status: 400,
			data: {
				endError:
					'Bitte bestätigen Sie, dass der Mietvertrag am 31.03.2025 endete, oder korrigieren Sie das Vertragsende.'
			}
		});
	});
});

describe('Mietvertrag löschen', () => {
	// noch nicht begonnen: er hat keine Mietstage
	it('löscht einen künftigen Mietvertrag und kehrt zur Mietvertragsliste zurück', async () => {
		const { calls, result } = runAction(actions.delete, 'c1', 204);

		await expect(result).rejects.toMatchObject({ status: 303, location: '/contracts' });
		expect(calls.filter((call) => call.method === 'DELETE')).toEqual([
			{ method: 'DELETE', url: 'http://localhost:3001/api/v1/contracts/c1', body: undefined }
		]);
	});

	// A-7 (#116): auch ohne JavaScript nur mit Bestätigung, dass er irrtümlich erfasst wurde; ob er begonnen hat,
	// entscheidet das Backend, und sein Text gilt auch hier (#788, Entscheid PO 24.10.2026)
	it('löscht keinen begonnenen Mietvertrag ohne Bestätigung des Irrtums', async () => {
		const { calls, result } = runAction(actions.delete, 'c1', 409, {}, deleteStarted);

		expect(await result).toMatchObject({
			status: 409,
			data: {
				deleteError:
					'Der Mietvertrag hat inzwischen begonnen. Laden Sie die Seite neu und bestätigen Sie beim Löschen, dass er irrtümlich erfasst wurde.'
			}
		});
		expect(calls.filter((call) => call.method === 'DELETE')).toEqual([
			{ method: 'DELETE', url: 'http://localhost:3001/api/v1/contracts/c1', body: undefined }
		]);
	});

	// in einem anderen Fenster gelöscht: der eigene Text, nicht die englische Meldung des Backends ohne Code
	it('meldet einen Mietvertrag, den es nicht mehr gibt, als nicht gelöscht', async () => {
		const { result } = runAction(actions.delete, 'c1', 404, {}, { error: 'Contract not found' });

		expect(await result).toMatchObject({
			status: 404,
			data: { deleteError: 'Mietvertrag konnte nicht gelöscht werden.' }
		});
	});

	it('löscht einen begonnenen Mietvertrag mit Bestätigung des Irrtums', async () => {
		const { calls, result } = runAction(actions.delete, 'c1', 204, { mistakeConfirmed: 'on' });

		await expect(result).rejects.toMatchObject({ status: 303, location: '/contracts' });
		expect(calls.filter((call) => call.method === 'DELETE').map((call) => call.url)).toEqual([
			'http://localhost:3001/api/v1/contracts/c1?confirmMistake=true'
		]);
	});

	// eine Abrechnung kam nach dem Laden der Seite dazu: die Meldung zum Code des Backends
	it('nennt den Grund, wenn das Backend einen Mietvertrag mit Abrechnung ablehnt', async () => {
		const { result } = runAction(actions.delete, 'c1', 409, { mistakeConfirmed: 'on' }, contractHasStatements);

		expect(await result).toMatchObject({
			status: 409,
			data: {
				deleteError:
					'Dieser Mietvertrag kann nicht gelöscht werden, weil eine Nebenkostenabrechnung seine Mietstage abrechnet. Laden Sie die Seite neu, um sie zu sehen.'
			}
		});
	});

	it('meldet einen Fehler, wenn das Backend das Löschen ablehnt', async () => {
		const { result } = runAction(actions.delete, 'c1', 400);

		expect(await result).toMatchObject({
			status: 400,
			data: { deleteError: 'Mietvertrag konnte nicht gelöscht werden.' }
		});
	});
});

// #464 (Entscheid zu F-13): ein späteres Akonto lässt sich löschen; eine Ablehnung bleibt im Dialog
describe('Akonto löschen', () => {
	it('löscht das Akonto mit seinem «Gültig ab»', async () => {
		const { calls, result } = runAction(actions.deleteAdvance, 'c1', 200, { validFrom: '2025-07-01' });
		await result;

		expect(calls).toEqual([
			{ method: 'DELETE', url: 'http://localhost:3001/api/v1/contracts/c1/advance-payments/2025-07-01', body: undefined }
		]);
	});

	// review 464-1 C-9: only a day goes into the backend path
	it('sendet kein Löschen für etwas anderes als einen Tag', async () => {
		const { calls, result } = runAction(actions.deleteAdvance, 'c1', 200, { validFrom: '../../c2' });

		expect(await result).toMatchObject({ status: 400 });
		expect(calls).toEqual([]);
	});

	// H-28 (#717, review h28o C-1): a day that does not exist is the backend's to refuse, shown with its code
	it('zeigt die Ablehnung eines Tages, den es nicht gibt, in eigenen Worten', async () => {
		const { calls, result } = runAction(actions.deleteAdvance, 'c1', 400, { validFrom: '2024-02-30' }, advanceDayInvalid);

		expect(await result).toMatchObject({
			status: 400,
			data: { advanceDeleteError: 'Beim Speichern ist ein Fehler aufgetreten. Versuchen Sie es später erneut.' }
		});
		expect(calls).toHaveLength(1);
	});

	it('nennt im Dialog, warum das Backend das Löschen ablehnt', async () => {
		const { result } = runAction(actions.deleteAdvance, 'c1', 400, { validFrom: '2024-07-01' }, advanceDeleteRefused);

		expect(await result).toMatchObject({
			status: 400,
			data: {
				validFrom: '2024-07-01',
				advanceDeleteError:
					'Das Akonto ab 01.07.2024 zählt im Entwurf NK-2024-0001. Löschen Sie zuerst den Entwurf.'
			}
		});
	});
});

// A-6 (#115): nach einem abgelaufenen befristeten Mietvertrag fragt die Seite, ob der Mieter noch in der Wohnung wohnt
describe('Abgelaufener befristeter Mietvertrag', () => {
	it('führt den Mietvertrag unbefristet weiter, indem es das Vertragsende entfernt', async () => {
		const { calls, result } = runAction(actions.continueOpenEnded, 'c1');
		await result;

		expect(calls).toEqual([
			{ method: 'PUT', url: 'http://localhost:3001/api/v1/contracts/c1', body: { endDate: null } }
		]);
	});

	// die Abrechnung rechnet die Zeit nach dem Vertragsende als Leerstand ab (A-10)
	it('sagt, welche Abrechnung das Weiterführen sperrt, und bietet den Entwurf an', async () => {
		const { result } = runAction(
			actions.continueOpenEnded,
			'c1',
			200,
			{},
			{},
			{
				status: 409,
				answer: refused
			}
		);

		expect(await result).toMatchObject({
			status: 409,
			data: {
				fixedTermError:
					'Die Nebenkostenabrechnung NK-2025-0003 (Entwurf) wurde mit den bisherigen Vertragsdaten berechnet. Sie können den Entwurf unten löschen und die Nebenkostenabrechnung danach neu erstellen.',
				fixedTermRefused: refused.statements
			}
		});
	});

	// Fachreview A-6 V-2: eine versendete Abrechnung ändert Dwello nicht; die Meldung spricht von keinem Datum, und
	// der Mietvertrag läuft rechtlich trotzdem weiter (M-3)
	it('sagt bei einer versendeten Abrechnung, dass Dwello das Vertragsende nicht entfernen kann', async () => {
		const sent = { statements: [{ ...refused.statements[0], status: 'sent' }] };
		const { result } = runAction(
			actions.continueOpenEnded,
			'c1',
			200,
			{},
			{},
			{
				status: 409,
				answer: sent
			}
		);

		expect(await result).toMatchObject({
			status: 409,
			data: {
				fixedTermError:
					'Die Nebenkostenabrechnung NK-2025-0003 (versendet) wurde mit den bisherigen Vertragsdaten berechnet. Dwello ändert sie nicht, darum kann Dwello das Vertragsende noch nicht entfernen. Für Sie und den Mieter läuft der Mietvertrag trotzdem unbefristet weiter. Berichtigen Sie zuerst jede dieser Abrechnungen. Öffnen Sie sie dazu und wählen Sie «Abrechnung berichtigen».'
			}
		});
	});

	it('meldet eine andere Ablehnung beim Weiterführen', async () => {
		const { result } = runAction(actions.continueOpenEnded, 'c1', 500);

		expect(await result).toMatchObject({
			status: 500,
			data: {
				fixedTermError: 'Beim Speichern ist ein Fehler aufgetreten. Versuchen Sie es später erneut.'
			}
		});
	});

	it('speichert am Mietvertrag, dass der Mieter ausgezogen ist', async () => {
		const { calls, result } = runAction(actions.movedOut, 'c1');
		await result;

		expect(calls).toEqual([
			{ method: 'PUT', url: 'http://localhost:3001/api/v1/contracts/c1', body: { movedOut: true } }
		]);
	});

	// im Dialog, der den Auszug bestätigt (personas a6 P-1)
	it('meldet im Dialog, wenn sich der Auszug nicht speichern lässt', async () => {
		const { result } = runAction(actions.movedOut, 'c1', 500);

		expect(await result).toMatchObject({
			status: 500,
			data: {
				movedOutError: 'Beim Speichern ist ein Fehler aufgetreten. Versuchen Sie es später erneut.'
			}
		});
	});
});

describe('Entwurf löschen und Mietvertrag unbefristet weiterführen', () => {
	type Call = { method?: string; url: string; body?: unknown };
	function run(statement: Record<string, unknown>, put = 200, answer: unknown = {}) {
		const calls: Call[] = [];
		const fetch = (async (url: string, init?: RequestInit) => {
			calls.push({ method: init?.method, url, body: init?.body && JSON.parse(String(init.body)) });
			if (url.includes('/statements/')) return Response.json(statement);
			return Response.json(answer, { status: init?.method === 'PUT' ? put : 200 });
		}) as typeof globalThis.fetch;
		const form = new FormData();
		form.append('statementId', DRAFT);
		const request = new Request('http://localhost:3000', { method: 'POST', body: form });
		const result = (actions.continueDeletingDraft as (event: never) => Promise<unknown>)({
			params: { id: 'c1' },
			fetch,
			request
		} as never);
		return { calls, result };
	}
	const draft = {
		id: DRAFT,
		contractId: 'c1',
		status: 'draft',
		periodStart: '2025-01-01',
		periodEnd: '2025-12-31',
		building: { id: 'b1' }
	};

	// #141: in einem Schritt, damit das Backend den Entwurf behält, wenn es ablehnt
	it('löscht den Entwurf mit dem Weiterführen und öffnet den Assistenten', async () => {
		const { calls, result } = run(draft);

		await expect(result).rejects.toMatchObject({
			status: 303,
			location: '/statements/generate?building=b1&start=2025-01-01&end=2025-12-31'
		});
		expect(calls.filter((call) => call.method).map((c) => [c.method, c.url, c.body])).toEqual([
			['PUT', 'http://localhost:3001/api/v1/contracts/c1', { endDate: null, deleteDraft: DRAFT }]
		]);
	});

	it('lässt das Backend entscheiden, ob es den genannten Entwurf löscht', async () => {
		const { calls, result } = run({ ...draft, contractId: 'c2' }, 400, draftNotAffected);

		expect(await result).toMatchObject({
			status: 400,
			data: { fixedTermError: 'Beim Speichern ist ein Fehler aufgetreten. Versuchen Sie es später erneut.' }
		});
		expect(calls.filter((call) => call.method === 'PUT')).toHaveLength(1);
	});
});

// #91: the contract's page names its agreed Nebenkosten; without the categories it still shows the rest
describe('Vereinbarte Nebenkosten am Mietvertrag', () => {
	const backend = (categories: Response) =>
		(async (url: string) =>
			url.endsWith('/categories/allowed')
				? categories
				: url.endsWith('/contracts/c1')
					? Response.json(contractDetail)
					: url.endsWith('/missing-statements')
						? Response.json([])
						: Response.json({ data: [], contracts: [] })) as typeof globalThis.fetch;
	const agreedCosts = async (categories: Response) =>
		(
			(await load({ params: { id: 'c1' }, fetch: backend(categories) } as never)) as {
				agreedCosts: unknown;
			}
		).agreedCosts;

	it('nennt die vereinbarten Kategorien beim Namen', async () => {
		const listed = Response.json([
			{ ...category, id: contractDetail.agreedCategoryIds[0], nameDE: 'Internet' },
			{ ...category, id: 'other', nameDE: 'Lift' }
		]);
		expect(await agreedCosts(listed)).toEqual(['Internet']);
	});

	it('zeigt den Mietvertrag ohne sie, wenn die Kategorien nicht geladen werden können', async () => {
		expect(await agreedCosts(new Response(null, { status: 500 }))).toBeNull();
	});
});
