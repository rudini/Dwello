import type { ExpiredInvoicePeriod } from '../../backend/src/api/invoice';
import type { IconName } from './ui/icons';
import type { IllustrationName } from './ui/illustrations';
import { formatDate } from './utils/format';
import { periodName, periodQuery } from './accounting-period';
import { m } from '$lib/paraglide/messages';

// the overview's deadlines, in their own module (fitness Ä1)
export { overviewDeadlines, type BackendDeadline, type Deadline } from './overview-deadlines';

/** What the overview knows: the dashboard counts plus the statements, letters and contracts with a date ahead */
export interface OverviewInput {
	portfolio: {
		totalBuildings: number;
		totalApartments: number;
		occupiedApartments: number;
		reletApartments: number;
	};
	// toSend: the current drafts, as the backend counts them (#454, H-28 #717)
	statementCounts: { draft: number; toSend: number; sent: number; paid: number; overdue: number };
	// the sent ones; once the Zahlungsfrist passed, whether a Mahnung is due now, else null, as the backend decides (#788)
	dueStatements: {
		id: string;
		tenantName: string;
		paymentDeadline: string;
		reminderDue?: boolean | null;
	}[];
	lettersToSend: number;
	// per building the parts of ended Abrechnungsperioden without a statement, the latest first (#211)
	// `outside`: an older statement of the building overlaps it, to bill outside Dwello (code review 1088-4 C-11)
	missingStatements?: { building: string; buildingId: string; periods: { start: string; end: string; outside?: boolean }[] }[];
	expiredInvoices?: ExpiredInvoicePeriod[]; // per building and Abrechnungsperiode, past the Aufbewahrungsfrist, not kept (#1410)
	// drafts with a change since and sent, paid or settled statements due for correcting, with what changed (#454)
	outdatedStatements?: {
		id: string;
		statementNumber: string;
		tenantName: string;
		status: string;
		buildingId: string;
		building: string;
		periodStart: string;
		periodEnd: string;
		invoices: number; // recorded, changed or deleted since
		fuelStock: boolean; // the Tankbestand changed since
		uncalculableKeys?: boolean; values?: boolean; // a key cannot be calculated (#1309), an apartment or a key changed (#1328)
		olderThanFiveYears: boolean; // the period ended more than five years ago, by the Swiss day (#788)
	}[];
	// moved out with a draft statement, still at the building's address (A-5, #114)
	oldAddresses?: { tenantId: string; tenantName: string }[];
	// ended by notice, still running and without a following contract (A-4)
	noticedContracts: {
		id: string;
		tenantName: string;
		apartmentId: string;
		apartmentNumber: string;
		endDate: string;
	}[];
	// agreed end passed, without a following contract and without «Mieter ist ausgezogen» (A-6)
	expiredContracts: { id: string; tenantName: string; endDate: string }[];
	// ehemalige Mieter with uploads from before their last Vertragsende (#178)
	formerTenants?: { tenantId: string; tenantName: string; endDate: string; count: number }[];
	// #506: an Übertrag no statement counts any more, settled by hand; the Saldo as the backend sends it
	openCarryOvers?: { id: string; statementNumber: string; tenantName: string; balance: string }[];
	// #1519: after the Vertragsende a Mietzinsdepot not released; its deadline and whether it passed, by the backend
	openDeposits?: { id: string; tenantName: string; endDate: string; releaseBy: string; passed: boolean; requestedOn: string | null }[];
}

/** One thing the landlord should do now, with the page where it is done */
export interface Task {
	id: string;
	title: string;
	text: string;
	href: string;
	action: string;
	icon: IconName;
	illustration?: IllustrationName; // set-up steps, where a new landlord starts
	link?: { href: string; label: string }; // a second way, shown as a text link beside the one action
	links?: { href: string; label: string }[]; // several of them, one per building and period (#454)
}

// Set-up in the order a new landlord needs it; only the first missing step is shown.
// Tasks are built when asked for, so their texts are in the language of the request
const setup: { missing: (portfolio: OverviewInput['portfolio']) => boolean; task: () => Task }[] = [
	{
		missing: (p) => p.totalBuildings === 0,
		task: () => ({
			id: 'first-building',
			title: m.dashboard_task_first_building(),
			text: m.dashboard_task_first_building_text(),
			href: '/buildings/new',
			action: m.buildings_add(),
			icon: 'building',
			illustration: 'building'
		})
	},
	{
		missing: (p) => p.totalApartments === 0,
		task: () => ({
			id: 'first-apartment',
			title: m.dashboard_task_first_apartment(),
			text: m.dashboard_task_first_apartment_text(),
			href: '/apartments/new',
			action: m.buildings_add_apartment(),
			icon: 'apartment',
			illustration: 'apartment'
		})
	},
	{
		missing: (p) => p.occupiedApartments + p.reletApartments === 0,
		task: () => ({
			id: 'first-contract',
			title: m.dashboard_task_first_contract(),
			text: m.dashboard_task_first_contract_text(),
			href: '/contracts/new',
			action: m.dashboard_add_contract(),
			icon: 'contract',
			illustration: 'contract'
		})
	}
];

type CountMessage = (inputs: { count: number }) => string;
const count = (n: number, one: CountMessage, many: CountMessage) =>
	(n === 1 ? one : many)({ count: n });

/**
 * The invoices of a building that fall into an Abrechnungsperiode (#211, #454): «Rechnungen 2025 ansehen», another
 * range by its days; named the building where the text names several (Fachreview 454-2 V-22)
 */
export function invoicesOf(period: { start: string; end: string }, building: string, named?: string) {
	const name = periodName(period);
	const filter = new URLSearchParams({ building, ...periodQuery(period) });
	return {
		href: `/invoices?${filter}`,
		label: named
			? m.dashboard_invoices_of_building({ building: named, period: name })
			: name === period.start.slice(0, 4)
				? m.dashboard_invoices_of_year({ year: name })
				: m.dashboard_invoices_of_period({ period: name })
	};
}

type Missing = NonNullable<OverviewInput['missingStatements']>;
// «Ahornhof (2025, 01.07.2024 – 31.12.2024), Seeblick (2023)»
const buildingsText = (missing: Missing) =>
	missing.map(({ building, periods }) => `${building} (${periods.map(periodName).join(', ')})`).join(', ');
// the periods Dwello can bill, or those to bill outside Dwello; buildings left without one dropped
const missingOf = (missing: Missing, outside: boolean) =>
	missing
		.map((b) => ({ ...b, periods: b.periods.filter((p) => !!p.outside === outside) }))
		.filter((b) => b.periods.length);
function missingText(missing: Missing) {
	const buildings = buildingsText(missing);
	return missing.flatMap((b) => b.periods).length === 1
		? m.dashboard_task_missing_period_text({ buildings })
		: m.dashboard_task_missing_periods_text({ buildings });
}
// the newest period without a statement, with its building
function newestInvoices(missing: Missing) {
	const [newest] = missing
		.flatMap((b) => b.periods.map((period) => ({ period, b })))
		.sort((x, y) => y.period.start.localeCompare(x.period.start));
	return invoicesOf(newest.period, newest.b.buildingId, missing.length > 1 ? newest.b.building : undefined);
}

type Outdated = NonNullable<OverviewInput['outdatedStatements']>;

// #454 (#408 point 7): the drafts no longer current, one way per building and period (Fachreview 454-1 V-14)
function outdatedDraftsTask(drafts: Outdated): Task | false {
	if (!drafts.length) return false;
	const ways = new Map<string, { href: string; label: string }>();
	for (const d of drafts) {
		const filter = new URLSearchParams({
			building: d.buildingId,
			...periodQuery({ start: d.periodStart, end: d.periodEnd }),
			status: 'draft'
		});
		const label = `${d.building}, ${periodName({ start: d.periodStart, end: d.periodEnd })}`;
		ways.set(String(filter), { href: `/statements?${filter}`, label });
	}
	return {
		id: 'outdated-drafts',
		title: count(drafts.length, m.dashboard_task_outdated_drafts_one, m.dashboard_task_outdated_drafts_many),
		text: outdatedDraftsText(drafts),
		href: '/statements?status=draft',
		action: m.dashboard_task_drafts_action(),
		icon: 'statement',
		links: [...ways.values()]
	};
}

// #1309 (Fachreview 1309-1): a key that cannot be calculated, alone or besides the other reasons
function outdatedDraftsText(drafts: Outdated) {
	const keyed = drafts.some((d) => d.uncalculableKeys);
	if (!keyed) return m.dashboard_task_outdated_drafts_text();
	const other = drafts.some((d) => !d.uncalculableKeys || d.invoices || d.fuelStock);
	return other
		? `${m.dashboard_task_outdated_drafts_text()} ${m.dashboard_task_outdated_drafts_and_key()}`
		: m.dashboard_task_outdated_drafts_key();
}

// What changed since a statement, as the statement page says it (#454, Fachreview 454-1 V-8)
export function laterText(invoices: number, fuelStock: boolean, values = false, draft = true) {
	if (!invoices && !fuelStock && values) return draft ? m.statements_later_values() : m.statements_later_values_sent(); // #1328, #1395 V-1
	const changed = invoices === 1 ? m.statements_later_one() : m.statements_later_many({ count: invoices });
	if (!fuelStock) return changed;
	return invoices ? m.statements_later_and_fuel_stock({ later: changed }) : m.statements_later_fuel_stock();
}

// #454 (#408 point 7, PO 2026-10-20 E-4, E-5): a sent, paid or settled statement to correct
const correctTasks = (statements: Outdated): Task[] =>
	statements.map((s) => ({
		id: `correct-${s.id}`,
		title: m.statements_correct(),
		text: [
			s.uncalculableKeys
				? m.dashboard_task_correct_key_text({ number: s.statementNumber, tenant: s.tenantName }) // #1309
				: m.dashboard_task_correct_text({ number: s.statementNumber, tenant: s.tenantName, later: laterText(s.invoices, s.fuelStock, s.values, false) }),
			s.olderThanFiveYears && m.dashboard_task_correct_old()
		]
			.filter(Boolean)
			.join(' '),
		href: `/statements/${s.id}`,
		action: m.dashboard_task_correct_action(),
		icon: 'statement'
	}));

// Recurring work, most urgent first: money already late, letters waiting at home, statements not yet sent
function workTasks({
	statementCounts,
	dueStatements,
	lettersToSend,
	missingStatements: allMissing = [],
	outdatedStatements = []
}: OverviewInput): Task[] {
	const [missingStatements, outside] = [missingOf(allMissing, false), missingOf(allMissing, true)];
	const outdatedDrafts = outdatedStatements.filter((s) => s.status === 'draft');
	// «Überfällig» from the day after the Zahlungsfrist, a Mahnung only when the backend names it due (#64, #107, #788);
	// an overdue statement whose list failed to load still counts
	const overdue =
		statementCounts.overdue - dueStatements.filter((s) => s.reminderDue === false).length;
	const tasks: (Task | false)[] = [
		// before a Mahnung of the same statement (Fachreview 454-1 V-12)
		...correctTasks(outdatedStatements.filter((s) => s.status !== 'draft')),
		overdue > 0 && {
			id: 'overdue',
			title: m.dashboard_task_overdue(),
			text: count(overdue, m.dashboard_task_overdue_text_one, m.dashboard_task_overdue_text_many),
			href: '/statements?status=overdue',
			action: m.dashboard_task_overdue_action(),
			icon: 'reminder'
		},
		lettersToSend > 0 && {
			id: 'letters',
			title: m.dashboard_task_letters(),
			text: count(
				lettersToSend,
				m.dashboard_task_letters_text_one,
				m.dashboard_task_letters_text_many
			),
			href: '/documents?status=to_send',
			action: m.dashboard_task_letters_action(),
			icon: 'mail'
		},
		outside.length > 0 && {
			id: 'missing-outside',
			title: m.dashboard_task_missing_outside(),
			// one period in the singular (code review 1088-5 C-15)
			text: (outside.flatMap((b) => b.periods).length === 1 ? m.dashboard_task_missing_outside_one : m.dashboard_task_missing_outside_text)({
				buildings: buildingsText(outside)
			}),
			href: '/contracts',
			action: m.dashboard_task_missing_outside_action(),
			icon: 'contract'
		},
		missingStatements.length > 0 && {
			// right after the Abrechnungsperiode, without a legal deadline: a UX choice (#64)
			id: 'missing-period',
			title: m.dashboard_task_missing_period(),
			text: missingText(missingStatements),
			href: '/statements/generate',
			action: m.dashboard_create_statements(),
			icon: 'calculate',
			link: newestInvoices(missingStatements)
		},
		outdatedDraftsTask(outdatedDrafts),
		statementCounts.toSend > 0 && {
			id: 'drafts',
			title: m.dashboard_task_drafts(),
			text: count(
				statementCounts.toSend,
				m.dashboard_task_drafts_text_one,
				m.dashboard_task_drafts_text_many
			),
			href: '/statements?status=draft',
			action: m.dashboard_task_drafts_action(),
			icon: 'statement'
		}
	];
	return tasks.filter((task): task is Task => !!task);
}

// A notice gives time to find the next tenant; the earliest end first (A-4)
const successorTasks = ({ noticedContracts }: OverviewInput): Task[] =>
	[...noticedContracts]
		.sort((a, b) => a.endDate.localeCompare(b.endDate))
		.map((c) => ({
			id: `successor-${c.id}`,
			title: m.dashboard_task_successor({ apartment: c.apartmentNumber }),
			text: m.dashboard_task_successor_text({ name: c.tenantName, date: formatDate(c.endDate) }),
			href: `/contracts/new?apartment=${c.apartmentId}`,
			action: m.dashboard_add_contract(),
			icon: 'contract'
		}));

// A draft would go to the apartment the tenant left: the new address first (A-5, #114)
const addressTasks = ({ oldAddresses = [] }: OverviewInput): Task[] =>
	oldAddresses.map((t) => ({
		id: `old-address-${t.tenantId}`,
		title: m.contracts_next_address(),
		text: m.statements_old_address({ name: t.tenantName }),
		href: `/tenants/${t.tenantId}/edit`,
		action: m.contracts_next_address(),
		icon: 'edit'
	}));

// The tenant who stayed after an agreed end continues the contract open-ended (Art. 266 Abs. 2 OR, A-6);
// wording of the question decided in #410 (#308)
const fixedTermTasks = ({ expiredContracts }: OverviewInput): Task[] =>
	[...expiredContracts]
		.sort((a, b) => a.endDate.localeCompare(b.endDate))
		.map((c) => ({
			id: `fixed-term-${c.id}`,
			title: m.dashboard_task_fixed_term(),
			text: m.contracts_fixed_term_question({ name: c.tenantName, date: formatDate(c.endDate) }),
			href: `/contracts/${c.id}`,
			action: m.dashboard_task_fixed_term_action(),
			icon: 'contract'
		}));
const formerCount = (count: number, endDate: string) =>
	(count === 1
		? m.dashboard_task_former_documents_text_one
		: m.dashboard_task_former_documents_text_many)({ count, date: formatDate(endDate) });
// ends once the landlord marks the documents as checked (#459); documents from the end day on are not counted
const formerDocumentTasks = ({ formerTenants = [] }: OverviewInput): Task[] =>
	formerTenants.map((t) => ({
		id: `former-documents-${t.tenantId}`,
		title: m.dashboard_task_former_documents({ name: t.tenantName }),
		text: `${formerCount(t.count, t.endDate)} ${m.tenants_former_documents_end_day()}`,
		href: `/tenants/${t.tenantId}`,
		action: m.dashboard_task_former_documents_action(),
		icon: 'document'
	}));

// #1410: may be deleted, else «Behalten» on the list it links to; ends once deleted or kept (as #459)
const retentionTasks = ({ expiredInvoices = [] }: OverviewInput): Task[] =>
	expiredInvoices.map((p) => ({
		id: `retention-${p.buildingId}-${p.start}`,
		title: m.dashboard_task_retention({ period: periodName(p), building: p.building }),
		text: (p.count === 1
			? m.dashboard_task_retention_text_one
			: m.dashboard_task_retention_text_many)({ count: p.count, date: formatDate(p.keepUntil) }),
		href: invoicesOf(p, p.buildingId).href,
		action: m.dashboard_task_retention_action(),
		icon: 'document'
	}));

// #506: the landlord claims, waives or pays out the Übertrag himself, then marks it on the statement
const carryTasks = ({ openCarryOvers = [] }: OverviewInput): Task[] =>
	openCarryOvers.map((c) => {
		const values = { number: c.statementNumber, tenant: c.tenantName, amount: Math.abs(Number(c.balance)).toFixed(2) }; // below CHF 5: no thousands
		return {
			id: `open-carry-${c.id}`,
			title: m.dashboard_task_open_carry_title(),
			text: Number(c.balance) < 0 ? m.dashboard_task_open_carry_refund(values) : m.dashboard_task_open_carry_due(values),
			href: `/statements/${c.id}`,
			action: m.dashboard_task_correct_action(),
			icon: 'statement'
		};
	});

// #1519: release it or claim by the deadline (Art. 257e Abs. 3 OR); once requested, only its recording (Fachreview 1519-1 V-1)
const depositTasks = ({ openDeposits = [] }: OverviewInput): Task[] =>
	openDeposits.map((d) => {
		const values = { end: formatDate(d.endDate), deadline: formatDate(d.releaseBy) };
		return {
			id: `deposit-${d.id}`,
			title: m.dashboard_task_deposit_title({ name: d.tenantName }),
			text: d.requestedOn
				? m.dashboard_task_deposit_text_requested({ end: values.end, requested: formatDate(d.requestedOn) })
				: (d.passed ? m.dashboard_task_deposit_text_passed : m.dashboard_task_deposit_text_open)(values),
			href: `/contracts/${d.id}`,
			action: m.dashboard_task_deposit_action(),
			icon: 'contract'
		};
	});

/** Tasks in the order they should be done; set-up comes first */
export function overviewTasks(input: OverviewInput): Task[] {
	const step = setup.find(({ missing }) => missing(input.portfolio));
	return [
		...(step ? [step.task()] : []),
		...workTasks(input),
		...addressTasks(input),
		...successorTasks(input),
		...fixedTermTasks(input),
		...depositTasks(input),
		...formerDocumentTasks(input),
		...retentionTasks(input),
		...carryTasks(input)
	];
}
