import { m } from '$lib/paraglide/messages';
import {
	apartmentName,
	apartmentOption,
	billedUntilError,
	impossible,
	impossibleYear,
	initialContractValues,
	agreedNames,
	ticked,
	managementFeeText,
	validateContract,
	type ContractFormValues
} from './contract-form';
import type { AvailabilityInfo, ContractForAvailability } from './utils/contract-availability';
import type { RentalContract } from './types';
import { formatCurrency, formatDateLong, plainAmount } from './utils/format';
import { apiCall } from './api';
import { isDay } from './contract-status';
import { browserStorage, readDraft } from './wizard-draft';
import type { ReadonlyURLSearchParams } from '$app/state';

type Field = keyof ContractFormValues;

/** The steps of "Mietvertrag erfassen" and the fields each one asks for */
export const contractSteps: { label: string; fields: Field[] }[] = [
	{
		get label() {
			return m.contracts_tenant();
		},
		fields: ['tenantId']
	},
	{
		get label() {
			return m.tenants_apartment();
		},
		fields: ['apartmentId']
	},
	{
		get label() {
			return m.contracts_period();
		},
		fields: ['startDate', 'endDate', 'billedUntil']
	},
	{
		get label() {
			return m.contracts_rent();
		},
		fields: [
			'baseRent',
			'additionalRent',
			'advancePayment',
			'flatRateUtilityCharge',
			'managementFee',
			'managementFeeRate'
		]
	},
	{
		get label() {
			return m.contracts_step_review();
		},
		fields: []
	}
];

/**
 * Errors of one step (counted from 1), checked when the user goes on; with `today` also «Abgerechnet bis» (#453), as
 * far as the wizard offers it (`startPast`)
 */
export function stepErrors(
	values: ContractFormValues,
	step: number,
	today = '',
	startPast = false
): Record<string, string> {
	const fields: string[] = contractSteps[step - 1].fields;
	const billed = today && billedUntilError(offeredBilledUntil(values, startPast), today);
	return Object.fromEntries(
		Object.entries({
			...validateContract(values),
			...dateErrors(values),
			...(billed && { billedUntil: billed })
		}).filter(([field]) => fields.includes(field))
	);
}

/**
 * #453 (#328): the wizard offers «Abgerechnet bis» for a Vertragsbeginn before today, as the backend says
 * (`startPast`, #815); otherwise it is not sent
 */
export const offeredBilledUntil = (values: ContractFormValues, startPast: boolean): ContractFormValues => ({
	...values,
	billedUntil: startDateNotice(values.startDate, startPast) && values.billedUntil ? values.billedUntil : undefined
});

function dateErrors({ startDate, endDate, isUnlimited }: ContractFormValues) {
	return {
		...(impossible(startDate) && { startDate: impossibleYear() }),
		...(!isUnlimited && impossible(endDate) && { endDate: impossibleYear() })
	};
}

/** Step to go back to when saving finds errors */
export function firstStepWithError(errors: Record<string, string>): number | null {
	const index = contractSteps.findIndex((step) => step.fields.some((field) => errors[field]));
	return index < 0 ? null : index + 1;
}

/** Plausibility hint: a contract without Akonto is allowed, but its consequence is easy to miss */
export function advancePaymentNotice(values: ContractFormValues): string | null {
	return parseFloat(values.advancePayment) > 0 ? null : m.contracts_no_advance_text();
}

const amount = (value: string) => parseFloat(value) || 0;

/** #429, #432: a Nebenkostenpauschale with ticked Nebenkosten (none chosen yet: all ticked) */
export function flatRateNotice(
	values: ContractFormValues,
	categories: { id: string }[]
): string | null {
	// only the boxes count: a category the form does not list is not billed (#522)
	const count = ticked(values.agreedCategoryIds, categories).length;
	if (!(amount(values.flatRateUtilityCharge ?? '') > 0) || count === 0) return null;
	if (!(amount(values.advancePayment) > 0)) return m.contracts_flat_rate_warning_text();
	// with an Akonto some ticks are right: warn only while every box is still ticked (#432, Helga 432 P-1)
	return count === categories.length ? m.contracts_flat_rate_warning_text_advance() : null;
}

/** The amounts in the form the checks and the backend read */
export const normalizeAmounts = (values: ContractFormValues): ContractFormValues => ({
	...values,
	baseRent: plainAmount(values.baseRent),
	advancePayment: plainAmount(values.advancePayment),
	flatRateUtilityCharge: plainAmount(values.flatRateUtilityCharge ?? ''),
	additionalRent: plainAmount(values.additionalRent)
});

/**
 * Plausibility hint: a start in the past is allowed (recording an old contract) but often a mistyped date; whether it
 * lies in the past, the backend says (`past`, #815)
 */
export function startDateNotice(startDate: string, past: boolean): string | null {
	return past && startDate && !impossible(startDate)
		? m.contracts_start_in_past({ date: formatDateLong(startDate) })
		: null;
}

/** Whether the Vertragsbeginn lies before today, by the Swiss day, as the backend answers (#815); false when unknown */
export async function startInPast(startDate: string): Promise<boolean> {
	if (!isDay(startDate) || impossible(startDate)) return false;
	const response = await apiCall<{ past: boolean }>(
		`/contracts/check-start?startDate=${encodeURIComponent(startDate)}`
	);
	return response.data?.past === true;
}

/** The contract in words, one line per fact, each with the step and the field (id or name) that change it */
export function contractSummary(
	values: ContractFormValues,
	tenants: { id: string; name: string }[],
	apartments: { id: string; unit: string; building: string }[],
	categories: { id: string; name: string }[] = [] // the umlagefähige ones the contract can agree (#91)
) {
	const flatRate = amount(values.flatRateUtilityCharge ?? '');
	const gross =
		amount(values.baseRent) +
		amount(values.advancePayment) +
		flatRate +
		amount(values.additionalRent);
	return [
		{
			label: m.contracts_tenant(),
			value: tenants.find((t) => t.id === values.tenantId)?.name ?? '',
			step: 1 as number | null,
			field: 'tenant'
		},
		{
			label: m.tenants_apartment(),
			value: chosenApartmentName(apartments, values.apartmentId),
			step: 2,
			field: 'apartment'
		},
		{
			label: m.tenants_contract_start(),
			value: formatDateLong(values.startDate),
			step: 3,
			field: 'startDate'
		},
		{
			label: m.dashboard_kind_contract_end(),
			value: values.isUnlimited ? m.contracts_unlimited() : formatDateLong(values.endDate),
			step: 3,
			field: values.isUnlimited ? 'duration' : 'endDate'
		},
		...(values.billedUntil
			? [
					{
						label: m.contracts_billed_until(),
						value: formatDateLong(values.billedUntil),
						step: 3,
						field: 'billedUntil'
					}
				]
			: []),
		{
			label: m.common_net_rent(),
			value: formatCurrency(amount(values.baseRent)),
			step: 4,
			field: 'baseRent'
		},
		{
			label: m.common_advance_payment(),
			value: formatCurrency(amount(values.advancePayment)),
			step: 4,
			field: 'advancePayment'
		},
		{
			label: m.common_flat_rate_utility_charge(),
			value: formatCurrency(flatRate),
			step: 4,
			field: 'flatRateUtilityCharge'
		},
		{
			label: m.common_additional_rent(),
			value: formatCurrency(amount(values.additionalRent)),
			step: 4,
			field: 'additionalRent'
		},
		{
			label: m.contracts_fee_label(),
			value: values.managementFee
				? managementFeeText(
						values.managementFee !== 'none',
						values.managementFee === 'own' ? values.managementFeeRate : null
					)
				: '',
			step: 4,
			field: 'managementFee'
		},
		{
			label: m.contracts_agreed_costs_label(),
			value:
				agreedNames(values.agreedCategoryIds, categories, values.agreedFrom).join(', ') ||
				m.contracts_agreed_costs_none(),
			step: 4,
			field: 'agreedCosts'
		},
		{ label: m.common_monthly_total(), value: formatCurrency(gross), step: null, field: '' }
	];
}

/**
 * What the wizard starts with: a draft from this browser, else empty; tenant, apartment and start given in the
 * address win (e.g. back from "Neuen Mieter erfassen"). Tenants and apartments deleted meanwhile are dropped.
 */
export function startValues(
	params: ReadonlyURLSearchParams,
	draft: ContractFormValues | null,
	known: { tenantIds: string[]; apartmentIds: string[] }
) {
	const fromUrl = initialContractValues(undefined, params);
	const values = { ...fromUrl, ...draft };
	values.tenantId = fromUrl.tenantId || values.tenantId;
	values.apartmentId = fromUrl.apartmentId || values.apartmentId;
	values.startDate = fromUrl.startDate || values.startDate;
	const dropped =
		(!!values.tenantId && !known.tenantIds.includes(values.tenantId)) ||
		(!!values.apartmentId && !known.apartmentIds.includes(values.apartmentId));
	if (!known.tenantIds.includes(values.tenantId)) values.tenantId = '';
	if (!known.apartmentIds.includes(values.apartmentId)) values.apartmentId = '';
	return { values, restored: !!draft, dropped };
}

/** The draft saved under `key`, its values checked against the address and the records; null without one */
export function restoredDraft(
	key: string,
	params: ReadonlyURLSearchParams,
	tenantId: string,
	records: { tenants: { id: string }[]; apartments: { id: string }[] }
) {
	const draft = readDraft<ContractFormValues>(browserStorage(), key);
	if (!draft) return null;
	// a tenant chosen before the page was live counts like one in the address
	const given = new URLSearchParams(params.toString());
	if (tenantId) given.set('tenant', tenantId);
	const start = startValues(given, draft.values, {
		tenantIds: records.tenants.map((t) => t.id),
		apartmentIds: records.apartments.map((a) => a.id)
	});
	return { values: start.values, restored: { at: draft.savedAt, dropped: start.dropped } };
}

/** The contracts of a tenant without a Vertragsende, with their apartment (#156) */
export function openContractsOf<A extends { id: string }>(
	apartments: A[],
	contracts: Map<string, ContractForAvailability[] | null> | null,
	{ tenantId, apartmentId }: { tenantId: string; apartmentId: string }
) {
	// #1158 (Sven P-3): only next to a chosen apartment, never beside a cleared choice's hint
	if (!apartmentId) return [];
	return apartments.flatMap((apartment) =>
		(contracts?.get(apartment.id) ?? [])
			.filter((c) => c.tenant_id === tenantId && !c.end_date)
			.map((c) => ({ id: c.id, apartment, tenant: c.tenant_name ?? '' }))
	);
}

/** A choice «Erneut versuchen» cleared: the apartment as the wizard names it and the open-ended contract that blocks it (#1153) */
export function clearedApartment(
	apartment: { unit: string; building: string },
	contracts: ContractForAvailability[]
) {
	const open = contracts.find((c) => !c.end_date);
	return {
		apartment: apartmentName(apartment.unit, apartment.building),
		contract: open && { id: open.id, tenant: open.tenant_name }
	};
}

/** The chosen apartment as the contract pages name it, empty before one is chosen */
export function chosenApartmentName(
	apartments: { id: string; unit: string; building: string }[],
	apartmentId: string
) {
	const apartment = apartments.find((a) => a.id === apartmentId);
	return apartment ? apartmentName(apartment.unit, apartment.building) : '';
}

/** Apartments to choose from: free ones first, rented ones shown but not selectable */
export function apartmentChoices(
	apartments: { id: string; unit: string; building: string; size?: string }[],
	availability: Map<string, AvailabilityInfo | null>
) {
	return apartments
		.map((apartment) => ({
			value: apartment.id,
			...apartmentOption(apartment, availability.get(apartment.id), false)
		}))
		.sort((a, b) => Number(a.disabled) - Number(b.disabled));
}

type Rent = Pick<ContractFormValues, 'baseRent' | 'additionalRent' | 'advancePayment' | 'flatRateUtilityCharge'>;
/** A contract as the contract list answers it, with what the wizard reads */
export type ListedContract = {
	id: string;
	tenantId?: string;
	startDate: string;
	endDate: string | null;
	terminated?: boolean;
	byAgreement?: boolean; // #1148
	status: RentalContract['status'];
	baseRent: string;
	additionalRent?: string | null;
	monthlyAdvancePayment?: string | null;
	flatRateUtilityCharge?: string | null; // «Nebenkostenpauschale» (#429)
};
const RENT = ['baseRent', 'additionalRent', 'advancePayment', 'flatRateUtilityCharge'] as const;
const kept = (amount?: string | null) => (Number(amount) ? String(amount) : ''); // a zero stays empty
const rentOf = (rent: Rent): Rent => ({
	baseRent: rent.baseRent,
	additionalRent: rent.additionalRent,
	advancePayment: rent.advancePayment,
	flatRateUtilityCharge: rent.flatRateUtilityCharge ?? ''
});

/** Amounts of the apartment's last contract that starts before `before`, to take over (#144) */
export function lastRent(
	response: { data?: { contracts?: ListedContract[] }; error?: unknown },
	before = ''
) {
	const last = (response.error ? [] : (response.data?.contracts ?? []))
		.filter((c) => !before || c.startDate.slice(0, 10) < before)
		.sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
	if (!last) return null;
	return {
		baseRent: kept(last.baseRent),
		additionalRent: kept(last.additionalRent),
		advancePayment: kept(last.monthlyAdvancePayment),
		flatRateUtilityCharge: kept(last.flatRateUtilityCharge),
		startDate: last.startDate,
		endDate: last.endDate,
		terminated: !!last.terminated,
		byAgreement: !!last.byAgreement,
		status: last.status
	};
}

/** True while the amounts are the taken-over ones, however they are written ("950" or "950.00") */
export const rentTakenOver = (values: Rent, rent: Rent | null) =>
	!!rent &&
	RENT.every(
		(key) => (parseFloat(plainAmount(values[key] ?? '')) || 0) === (parseFloat(rent[key] ?? '') || 0)
	);

/** The amounts to fill in: only into empty fields or ones still holding the amounts filled in before */
export function rentToPreset(values: Rent, rent: Rent | null, preset: Rent | null): Rent | null {
	if (!RENT.every((key) => !values[key]) && !rentTakenOver(values, preset)) return null;
	if (rent) return rentOf(rent);
	return preset
		? { baseRent: '', additionalRent: '', advancePayment: '', flatRateUtilityCharge: '' }
		: null;
}
