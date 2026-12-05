import type { RentalContract } from '../types';

/** «Mietzinsgrundlage» (#1524) as typed: numbers with comma or point, the month as MM.JJJJ, days as YYYY-MM-DD */
export interface RentBasisValues {
	referenceRate: string;
	cpi: string; // «Landesindex der Konsumentenpreise» in points
	cpiMonth: string;
	cpiBase: string; // the base month (YYYY-MM-01) of the index, «Dezember 2020 = 100» (#1532)
	rentFixedOn: string; // «Letzte Mietzinsfestsetzung»: the day from which today's net rent applies (#1532)
}

/** The month MM.JJJJ as its first day, YYYY-MM-01, as the backend reads it; it checks the month (#1524) */
export const monthDay = (text: string) => {
	const [month, year, ...rest] = text.split('.');
	return year && !rest.length ? `${year}-${month.padStart(2, '0')}-01` : text; // «03.2024.99» goes as typed
};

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
