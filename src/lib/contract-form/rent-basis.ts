import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import type { RentalContract } from '../types';
import { formatDate } from '../utils/format';

/** «Mietzinsgrundlage» (#1524) as typed: numbers with comma or point, the month as MM.JJJJ, days as YYYY-MM-DD */
export interface RentBasisValues {
	referenceRate: string;
	cpi: string; // «Landesindex der Konsumentenpreise» in points
	cpiMonth: string;
	cpiBase: string; // the base month (YYYY-MM-01) of the index, «Dezember 2020 = 100» (#1532)
	rentFixedOn: string; // «Letzte Mietzinsfestsetzung»: the day from which today's net rent applies (#1532)
}

// the LIK bases of the BFS, newest first, each published from the month after it (Fachreview 1524-1 V-1)
export const CPI_BASES = [
	'2025-12',
	'2020-12',
	'2015-12',
	'2010-12',
	'2005-12',
	'2000-05',
	'1993-05',
	'1982-12'
].map((month) => `${month}-01`);

/** The month MM.JJJJ as its first day, YYYY-MM-01, as the backend reads it; it checks the month (#1524) */
export const monthDay = (text: string) => {
	const [month, year] = text.split('.');
	return year ? `${year}-${month.padStart(2, '0')}-01` : text;
};

/** The base in force in a month (YYYY-MM-01): the newest one before it; '' before the oldest (#1532) */
export const baseOf = (month: string) => CPI_BASES.find((base) => base < month) ?? '';

type Stored = Partial<Pick<RentalContract, keyof RentBasisValues>>;

// a stored decimal with at least `places` decimals: "1.7500" -> "1.75", "100.00" -> "100.0"
const decimals = (stored: string, places: number) => {
	const [whole, fraction = ''] = String(Number(stored)).split('.');
	return `${whole}.${fraction.padEnd(places, '0')}`;
};
const typed = (stored: string | null | undefined) => (stored ? String(Number(stored)) : '');
const plain = (text: string) => (text ? text.replace(',', '.') : null);

/** The form's values of a contract's rent basis */
export const rentBasisValues = (contract: Stored): RentBasisValues => ({
	referenceRate: typed(contract.referenceRate),
	cpi: typed(contract.cpi),
	cpiMonth: contract.cpiMonth
		? `${contract.cpiMonth.slice(5, 7)}.${contract.cpiMonth.slice(0, 4)}`
		: '',
	cpiBase: contract.cpiBase ?? '',
	rentFixedOn: contract.rentFixedOn ?? ''
});

/** The rent basis as the contract API takes it; an empty value is not recorded */
export const rentBasisBody = (values: RentBasisValues) => ({
	referenceRate: plain(values.referenceRate),
	cpi: plain(values.cpi),
	cpiMonth: monthDay(values.cpiMonth) || null,
	cpiBase: values.cpiBase || null,
	rentFixedOn: values.rentFixedOn || null
});

/** A month in words in the UI language, e.g. «März 2024» */
export const monthName = (month: string) =>
	new Date(month).toLocaleDateString(`${getLocale()}-CH`, {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	});

/** The rent basis as the contract shows it; null when nothing of it is recorded */
export function rentBasisShown(contract: Stored) {
	const { referenceRate, cpi, cpiMonth, cpiBase, rentFixedOn } = contract;
	if (!referenceRate && !cpi && !rentFixedOn) return null;
	const missing = m.contracts_rent_basis_value_missing();
	return {
		referenceRate: referenceRate
			? m.contracts_rent_basis_rate_shown({ rate: decimals(referenceRate, 2) })
			: missing,
		cpi:
			cpi && cpiMonth && cpiBase
				? m.contracts_rent_basis_cpi_shown({
						value: decimals(cpi, 1),
						month: monthName(cpiMonth),
						base: monthName(cpiBase)
					})
				: missing,
		rentFixedOn: rentFixedOn ? formatDate(rentFixedOn) : missing
	};
}
