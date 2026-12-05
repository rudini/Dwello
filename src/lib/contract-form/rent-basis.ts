import type { RentalContract } from '../types';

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

/** The base after the month changed: a base the landlord chose stays (Fachreview 1524-2 V-8) */
export const preselectedBase = (previousMonth: string, base: string, month: string) =>
	(!base || base === baseOf(previousMonth)) && isMonth(month) ? baseOf(month) || base : base;

// only a month the backend takes preselects; «Februar 2022» or «2.22» keeps the base (Persona Helga 1524 P-1)
const isMonth = (month: string) =>
	month.length === 10 && month.endsWith('-01') && !isNaN(Date.parse(month));

export type Stored = Partial<Pick<RentalContract, keyof RentBasisValues>>;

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
	cpiBase: (values.cpi || values.cpiMonth) && values.cpiBase ? values.cpiBase : null, // Fachreview 1524-2 V-7
	rentFixedOn: values.rentFixedOn || null
});
