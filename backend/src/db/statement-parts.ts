/**
 * What a statement keeps of its positions' calculation for the PDF (jsonb columns of `utility_statements` and
 * `utility_statement_line_items`, schema.ts)
 */

/** A delivery into the tank, of another fuel ('fuel', #1478), or into no tank ('noTank', #1480): it counts over the
 *  whole period of its delivery date (#451, #1470) */
export type Delivery = true | 'fuel' | 'noTank';

/** Own value and the building's total by unit: the fraction a simple distribution key gives the apartment */
export type KeyValues = Record<'area' | 'units' | 'rooms', [number, number]>;

// A month's share of the heating costs; a month split by a move-in or move-out with its share in the profile and its
// days (#451), absent before
export type MonthShare = { month: number; percentage: number; full?: number; days?: number; total?: number };

// #1284: a position's part before or from the day an apartment no longer exists, calculated with the amounts it prints:
// the building's costs in the part, the apartment's share of them among the apartments that count, the tenant's share
export type LineSegment = {
	start: string;
	end: string;
	count: number; // the apartments that count
	keyValues: KeyValues;
	costs: number;
	apartment: number;
	periodShare: number;
	days?: number; // the share as days, when it is one
	total?: number;
	profileShare?: number; // heating costs by the Heizprofil: the part's percentage of the position's costs
	share: number;
	discontinued?: { number: string; date: string }[]; // the apartments that no longer count from its start
	changed?: SizeChange[]; // #1301: the apartments with other values from its start, kept for the PDF (Fachreview 1301-1 V-5)
};

/** #1301: an apartment's Fläche and Zimmeranzahl from a day and up to the day before */
export type SizeChange = { number: string; date: string; area: number; rooms: number; earlierArea: number; earlierRooms: number };

// An invoice of a position over different days (#226): its days in the period, its amount for them, the tenant's days
export type InvoicePart = {
	start: string;
	end: string;
	amount: number;
	days: number;
	total: number;
	noPeriod?: true; // an invoice without Leistungszeitraum: it bills the period (#241)
	whole?: { start: string; end: string; amount: number }; // a Leistungszeitraum beyond the period, with the invoice's amount
	fuelStock?: true; // the change of the Tankbestand, not an invoice (#239)
	delivery?: Delivery; // it bills the whole period (#1470)
	// a heating invoice shared by the Heizprofil's months in its days (#71): the tenant's months, those days' months
	profile?: { percent: number; months: MonthShare[]; periodMonths: MonthShare[] };
};

/** One line of the Akonto on a statement (#464): whole months of one amount, or the days of a split month */
export type AdvanceLine = { from: string; to: string; amount: number; total: number } & (
	| { months: number }
	| { days: number; daysInMonth: number }
);

/** A payment taken back (#92): the day of the reset and what it cleared */
export type PaymentReset = { resetOn: string; paidDate: string | null; paidAmount: string | null; part?: boolean }; // part: a part payment (#999), absent before
/** A payment recorded on a statement, a part payment too (#959): the amount with the sign of the Saldo */
export type Payment = { date: string; amount: string; recordedAt?: string; bankRef?: string }; // recordedAt: when it was entered (#999), absent before; bankRef: the bank's reference of a payment taken over from a bank statement (#1516)
