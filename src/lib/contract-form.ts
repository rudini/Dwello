import { m } from '$lib/paraglide/messages';
import type { RentalContract } from './types';
import { formatDate, isFeeRate, parsePercent } from './utils/format';
import { contractPeriod } from './contract-status';
import { rentBasisBody, type RentBasisValues } from './contract-form/rent-basis';
import {
	checkDateRangeOverlap,
	type AvailabilityInfo,
	type ContractForAvailability
} from './utils/contract-availability';
import type { ReadonlyURLSearchParams } from '$app/state';

/** Input of the contract form; amounts stay as typed, the backend takes decimals as strings */
export interface ContractFormValues {
	tenantId: string;
	apartmentId: string;
	startDate: string;
	endDate: string;
	isUnlimited: boolean;
	terminated?: boolean; // the end is a Kündigungstermin of an open-ended contract (A-1), only when editing
	byAgreement?: boolean; // with terminated: the end is an Aufhebungsvereinbarung (#1148)
	billedUntil?: string; // «Abgerechnet bis» (#133); in the wizard only for a Vertragsbeginn before today (#453); '' for none
	baseRent: string;
	additionalRent: string;
	advancePayment: string;
	advancePaymentFrom?: string; // «Gültig ab» of the Akonto (#464), only when editing
	savedAdvance?: string; // the Akonto as loaded: unchanged, it is not sent again (fach review 464-2 V-2)
	flatRateUtilityCharge?: string; // «Nebenkostenpauschale» (#429); absent in a draft saved before it
	// «Verwaltungspauschale vereinbart» (#89): at the run's rate, an own rate, none; '' until chosen (no default)
	managementFee: '' | 'run' | 'own' | 'none';
	managementFeeRate: string; // the own rate as typed, comma or point
	agreedCategoryIds?: string[]; // #91: the agreed Nebenkosten; absent on a new contract: every umlagefähige category
	agreedFrom?: Record<string, string>; // #368: «Vereinbart ab» per category, '' for none
	rentBasis?: RentBasisValues; // «Mietzinsgrundlage» (#1524), only when editing
}

/** «Verwaltungspauschale» of a contract in words: not agreed, at the run's rate or its own rate (#89) */
export const managementFeeText = (
	agreed: boolean | undefined,
	ownRate: string | null | undefined
) =>
	!agreed
		? m.contracts_fee_shown_none()
		: ownRate != null
			? m.contracts_fee_shown_own({ percent: String(parsePercent(ownRate)) })
			: m.contracts_fee_shown_run();

const feeChoice = (contract: RentalContract): ContractFormValues['managementFee'] =>
	!contract.managementFeeAgreed ? 'none' : contract.managementFeePercent != null ? 'own' : 'run';

const dateForInput = (date: string | null | undefined) =>
	date ? new Date(date).toISOString().split('T')[0] : '';

/** The help at «Akonto»: the glossary's text and what the field adds (#698) */
export const advanceHelp = () => `${m.glossary_advance_text()} ${m.contracts_advance_help_more()}`;

// A date field typed over can end up in year 12026; such a date is surely a typing mistake
export const impossibleYear = () => m.common_error_impossible_year();
export const impossible = (date: string) => !!date && !/^(19|20)\d\d-/.test(date);

// a changed Akonto goes with its «Gültig ab»; on a new contract it always goes
const advanceChanged = (values: ContractFormValues) =>
	values.savedAdvance === undefined || Number(values.advancePayment || 0) !== Number(values.savedAdvance || 0);

/** Values of the contract being edited, or of a new contract for the tenant and apartment given in the URL */
export function initialContractValues(
	contract: RentalContract | undefined,
	params: ReadonlyURLSearchParams
): ContractFormValues {
	if (!contract) {
		const start = params.get('start') || '';
		return {
			tenantId: params.get('tenant') || '',
			apartmentId: params.get('apartment') || '',
			startDate: impossible(start) ? '' : start, // the day after the contract it follows (#156), never one the date check refuses (#296)
			endDate: '',
			isUnlimited: true,
			billedUntil: '',
			baseRent: '',
			additionalRent: '',
			advancePayment: '',
			flatRateUtilityCharge: '',
			managementFee: '',
			managementFeeRate: ''
		};
	}
	return {
		tenantId: contract.tenantId,
		apartmentId: contract.apartmentId,
		startDate: dateForInput(contract.startDate),
		endDate: dateForInput(contract.endDate),
		isUnlimited: !contract.endDate,
		terminated: !!contract.terminated,
		byAgreement: !!contract.byAgreement,
		billedUntil: dateForInput(contract.billedUntil),
		baseRent: String(contract.baseRent),
		additionalRent: String(contract.additionalRent || ''),
		advancePayment: String(contract.monthlyAdvancePayment || ''),
		// «Gültig ab» of a new Akonto, proposed by the backend by the Swiss day (#464, #815)
		advancePaymentFrom: contract.advancePayments && (contract.proposedAdvanceFrom ?? undefined),
		savedAdvance: String(contract.monthlyAdvancePayment || ''),
		flatRateUtilityCharge: String(contract.flatRateUtilityCharge || ''),
		managementFee: feeChoice(contract),
		managementFeeRate: contract.managementFeePercent ?? '',
		agreedCategoryIds: contract.agreedCategoryIds,
		agreedFrom: contract.agreedFrom
	};
}

function endDateError({ isUnlimited, startDate, endDate }: ContractFormValues) {
	if (isUnlimited) return undefined;
	if (!endDate) return m.contracts_error_end_required();
	if (startDate && new Date(endDate) <= new Date(startDate))
		return m.contracts_error_end_before_start();
}

// Francs and up to two decimals of Rappen; anything else ("1.450", "1,450.00") would be read as a wrong amount
export const FRANCS = /^\d+(\.\d{1,2})?$/;
const amountHint = () => m.contracts_error_amount();

function baseRentError(baseRent: string) {
	if (!baseRent) return m.contracts_error_base_rent_required();
	if (!FRANCS.test(String(baseRent))) return amountHint();
	if (parseFloat(baseRent) <= 0) return m.contracts_error_rent_invalid();
}

// Optional amounts may be left empty, but not negative
const amountError = (amount: string) =>
	amount && !FRANCS.test(String(amount)) ? amountHint() : undefined;

// An own rate is greater than 0 up to 10 %: 0 % means «Nein» (#447, decided in #402)
function ownRateError(typed: string) {
	const rate = parsePercent(typed);
	if (rate === 0) return m.contracts_error_fee_rate_zero();
	return isFeeRate(rate) ? undefined : m.contracts_error_fee_rate();
}

/** Error message per field; empty when the contract can be saved */
export function validateContract(values: ContractFormValues): Record<string, string> {
	const errors = {
		tenantId: values.tenantId ? undefined : m.contracts_error_tenant_required(),
		apartmentId: values.apartmentId ? undefined : m.contracts_error_apartment_required(),
		startDate: values.startDate ? undefined : m.contracts_error_start_required(),
		endDate: endDateError(values),
		baseRent: baseRentError(values.baseRent),
		additionalRent: amountError(values.additionalRent),
		advancePayment: amountError(values.advancePayment),
		advancePaymentFrom:
			values.advancePaymentFrom === '' && advanceChanged(values)
				? m.contracts_error_advance_from_required()
				: undefined,
		flatRateUtilityCharge: amountError(values.flatRateUtilityCharge ?? ''),
		managementFee: values.managementFee ? undefined : m.contracts_error_fee_choice(),
		managementFeeRate:
			values.managementFee === 'own' ? ownRateError(values.managementFeeRate) : undefined
	};
	return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as Record<
		string,
		string
	>;
}

/** #453 (#337): «Abgerechnet bis» after today or before the Vertragsbeginn, refused as the backend does */
export function billedUntilError({ billedUntil, startDate }: ContractFormValues, today: string) {
	if (!billedUntil) return undefined;
	if (billedUntil > today) return m.backend_billed_until_future();
	if (startDate && billedUntil < startDate)
		return m.backend_billed_until_before_start({ date: formatDate(startDate) });
}

/** Request body of the contract API; `shown`: the categories the form has a box for (#91) */
export const contractBody = (values: ContractFormValues, shown: { id: string }[]) => ({
	tenantId: values.tenantId,
	apartmentId: values.apartmentId,
	startDate: values.startDate,
	endDate: values.isUnlimited ? null : values.endDate,
	terminated: !values.isUnlimited && !!values.terminated,
	// only with an end of an open-ended contract: a notice and an Aufhebungsvereinbarung are told apart (#1148)
	...(!values.isUnlimited && values.terminated && { byAgreement: !!values.byAgreement }),
	baseRent: String(values.baseRent),
	additionalRent: String(values.additionalRent || 0),
	...(advanceChanged(values) && {
		monthlyAdvancePayment: String(values.advancePayment || 0),
		...(values.advancePaymentFrom && { advancePaymentFrom: values.advancePaymentFrom })
	}),
	flatRateUtilityCharge: String(values.flatRateUtilityCharge || 0),
	managementFeeAgreed: values.managementFee !== 'none',
	managementFeePercent:
		values.managementFee === 'own' ? String(parsePercent(values.managementFeeRate)) : null,
	...(values.billedUntil !== undefined && { billedUntil: values.billedUntil || null }),
	...(values.rentBasis && rentBasisBody(values.rentBasis)),
	// the ticked boxes, also without a click: a category the form does not list is neither agreed nor kept (#522)
	agreedCategoryIds: ticked(values.agreedCategoryIds, shown).map((category) => category.id),
	// #368: the day of a ticked category only
	agreedFrom: Object.fromEntries(
		ticked(values.agreedCategoryIds, shown)
			.map((category) => [category.id, values.agreedFrom?.[category.id]])
			.filter(([, from]) => from)
	)
});

/** The agreed Nebenkosten among the categories shown; without a choice every one (#91) */
export const ticked = <C extends { id: string }>(agreed: string[] | undefined, categories: C[]) =>
	categories.filter((category) => agreed?.includes(category.id) ?? true);

export const agreedNames = (
	agreed: string[] | undefined,
	categories: { id: string; name: string }[],
	from: Record<string, string> = {}
) =>
	ticked(agreed, categories).map(({ id, name }) =>
		from[id] ? m.contracts_agreed_from_item({ category: name, date: formatDate(from[id]) }) : name
	);

/**
 * An apartment's contracts as the contract list answers them, in the shape the availability check reads; null when
 * they could not be loaded, also for an answer without a list: the apartment is then not free (#143)
 */
export function forAvailability(response: {
	data?: {
		contracts?: {
			id: string;
			startDate: string;
			endDate: string | null;
			tenantId?: string;
			tenantName?: string;
			tenantAnonymised?: boolean;
			terminated?: boolean;
			byAgreement?: boolean;
			status?: RentalContract['status'];
		}[];
	};
	error?: unknown;
}): ContractForAvailability[] | null {
	const list = response.data?.contracts;
	if (response.error || !Array.isArray(list)) return null;
	return list.map((c) => ({
		id: c.id,
		start_date: c.startDate,
		end_date: c.endDate,
		tenant_id: c.tenantId,
		tenant_name: c.tenantName,
		tenant_anonymised: c.tenantAnonymised,
		terminated: c.terminated,
		byAgreement: c.byAgreement,
		contract_status: c.status
	}));
}

/** An apartment as the contract pages name it, «Wohnung 2.01 · Ahornhof» (persona Helga H15-9, #668) */
export const apartmentName = (unit: string, building: string) =>
	`${m.buildings_apartment_number({ number: unit })} · ${building}`;

/**
 * Choice of an apartment: rented apartments cannot be chosen, except the one of the contract being edited; null for
 * an apartment whose contracts could not be loaded: it is not shown as free (#151, W-01)
 */
export function apartmentOption(
	apartment: { unit: string; building: string; size?: string },
	availability: AvailabilityInfo | null | undefined,
	isCurrent: boolean
): { label: string; disabled: boolean } {
	const name = `${apartmentName(apartment.unit, apartment.building)}${apartment.size ? `, ${apartment.size}` : ''}`;
	if (isCurrent) return { label: m.contracts_option_current({ name }), disabled: false };
	if (availability === null)
		return { label: m.contracts_option_unchecked({ name }), disabled: false };
	if (availability?.hasOngoingContract)
		return { label: m.contracts_option_unavailable({ name }), disabled: true };
	if (availability?.availableFrom)
		return {
			label: m.contracts_option_available_from({
				name,
				date: formatDate(availability.availableFrom)
			}),
			disabled: false
		};
	return { label: name, disabled: false };
}

/** Earliest start and its notice for an apartment that becomes free later */
export function availableFrom(availability: AvailabilityInfo | null | undefined) {
	if (!availability) return { min: undefined, notice: null };
	return {
		min: availability.availableFrom || undefined,
		notice: availability.statusType === 'available-from' ? availability.message : null
	};
}

/** Start date a new contract gets once its apartment is chosen: the day the apartment becomes free, never one the date check refuses (#296) */
export function suggestedStartDate(
	startDate: string,
	availability: AvailabilityInfo | null | undefined
) {
	const free = availability?.availableFrom;
	return startDate || !free || impossible(free) ? null : free;
}

/** The other contract of an overlap: its tenant (none when anonymised), period and status, as the backend says */
type Overlapped = {
	id: string;
	tenant?: string;
	start: string;
	end?: string | null;
	terminated?: boolean;
	byAgreement?: boolean; // #1148
	status?: RentalContract['status'];
};

/** An overlap in words, the field its advice is about and the other contract, to link to it (#667) */
export type Overlap = {
	text: string;
	field: 'startDate' | 'endDate';
	contract: { id: string; tenant?: string };
};

/**
 * The advice states the condition, then the check against the signed lease, then the other contract; «Befristet»
 * only in the wizard with «Unbefristet» chosen (#667, Dr. Weber W-04, W-07; fach review b667 step 1 M-1, step 5)
 */
function adviceOf(other: Overlapped, values: ContractFormValues, wizard: boolean) {
	if (other.start > values.startDate) {
		const date = formatDate(other.start);
		return wizard && values.isUnlimited
			? m.contracts_overlap_advice_end_before({ date })
			: m.contracts_overlap_advice_end_earlier({ date });
	}
	if (other.end) return m.contracts_overlap_advice_start_after({ date: formatDate(other.end) });
	if (other.start === values.startDate) return m.contracts_overlap_advice_same_start();
	const date = formatDate(values.startDate);
	return wizard
		? m.contracts_overlap_advice_end_other({ date })
		: m.contracts_overlap_advice_end_other_edit({ date });
}

function overlapOf(other: Overlapped, values: ContractFormValues, wizard: boolean): Overlap {
	const period = contractPeriod(
		other.start,
		other.end,
		other.status ?? 'active',
		other.terminated,
		other.byAgreement
	);
	const said = other.tenant
		? m.contracts_overlap_with({ tenant: other.tenant, period })
		: m.contracts_overlap_with_anonymised({ period });
	// an earlier Vertragsende is advised at its field (fach review b667 V-3)
	const atEnd = other.start > values.startDate && !values.isUnlimited;
	return {
		text: `${said} ${adviceOf(other, values, wizard)}`,
		field: atEnd ? 'endDate' : 'startDate',
		contract: { id: other.id, tenant: other.tenant }
	};
}

/** The backend's refusal of an overlap in words; null for any other refusal */
export function overlapRefusal(
	{ code, params }: { code?: string; params?: Record<string, string | number> },
	values: ContractFormValues,
	wizard: boolean
): Overlap | null {
	if (code !== 'CONTRACT_OVERLAP' || !params?.start) return null;
	const { contract, tenant, start, end, terminated, byAgreement, status } = params;
	return overlapOf(
		{
			id: String(contract),
			tenant: tenant ? String(tenant) : undefined,
			start: String(start),
			end: end ? String(end) : null,
			terminated: terminated === 1,
			byAgreement: byAgreement === 1,
			status: status as RentalContract['status']
		},
		values,
		wizard
	);
}

/** The same when the browser finds the overlap in the apartment's contracts (fach review b667 V-1) */
export function overlapError(
	values: ContractFormValues,
	contracts: ContractForAvailability[],
	wizard: boolean,
	excludeContractId?: string
): Overlap | null {
	const endDate = values.isUnlimited ? null : values.endDate || null;
	const other =
		values.startDate &&
		checkDateRangeOverlap(values.startDate, endDate, contracts, excludeContractId);
	if (!other) return null;
	return overlapOf(
		{
			id: other.id,
			tenant: other.tenant_anonymised ? undefined : other.tenant_name,
			start: String(other.start_date),
			end: other.end_date && String(other.end_date),
			terminated: other.terminated,
			byAgreement: other.byAgreement,
			status: other.contract_status
		},
		values,
		wizard
	);
}
