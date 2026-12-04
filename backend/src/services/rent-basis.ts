import { rentalContracts } from '../db/schema';
import { CodedError, type ErrorCode } from './coded-error';

/** «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524), as the contract's API answers it */
export const rentBasisFields = {
	referenceRate: rentalContracts.referenceRate,
	cpi: rentalContracts.cpi,
	cpiMonth: rentalContracts.cpiMonth,
	cpiBase: rentalContracts.cpiBase,
	rentFixedOn: rentalContracts.rentFixedOn
};

type RentBasis = Record<keyof typeof rentBasisFields, string | null>;

/** The rent basis of a contract row */
export const rentBasisOf = ({
	referenceRate,
	cpi,
	cpiMonth,
	cpiBase,
	rentFixedOn
}: RentBasis): RentBasis => ({
	referenceRate,
	cpi,
	cpiMonth,
	cpiBase,
	rentFixedOn
});

const DECIMAL = /^\d+(\.\d{0,3}0*)?$/; // up to three decimals, as stored with trailing zeros too
const MONTH = /^\d{4}-(0[1-9]|1[0-2])-01$/; // a month as its first day
const QUARTERS_FROM = '2010-01-01'; // Referenzzinssatz in Viertelprozenten (Art. 12a VMWG), Fachreview 1524-1 V-2

const inRange = (text: string, above: number, upTo: number) =>
	DECIMAL.test(text) && Number(text) > above && Number(text) <= upTo;

function rateCode({ referenceRate, rentFixedOn }: Partial<RentBasis>) {
	if (!referenceRate) return undefined;
	if (!inRange(referenceRate, 0, 10)) return 'RENT_BASIS_RATE';
	if ((rentFixedOn ?? '') >= QUARTERS_FROM && !Number.isInteger(Number(referenceRate) * 4))
		return 'RENT_BASIS_RATE_STEP';
}

function cpiCode({ cpi, cpiMonth }: Partial<RentBasis>) {
	if (!cpi) return cpiMonth ? 'RENT_BASIS_CPI_MISSING' : undefined;
	if (!inRange(cpi, 0, 999.999)) return 'RENT_BASIS_CPI';
}

function monthCode({ cpi, cpiMonth, rentFixedOn }: Partial<RentBasis>) {
	if (!cpiMonth) return cpi ? 'RENT_BASIS_CPI_MONTH_MISSING' : undefined;
	if (!MONTH.test(cpiMonth)) return 'RENT_BASIS_CPI_MONTH_INVALID';
	if (rentFixedOn && cpiMonth > rentFixedOn) return 'RENT_BASIS_CPI_MONTH_AFTER_FIXING';
}

function fixedOnCode(
	{ referenceRate, cpi, cpiMonth, cpiBase, rentFixedOn }: Partial<RentBasis>,
	today: string
) {
	if (!rentFixedOn)
		return referenceRate || cpi || cpiMonth || cpiBase ? 'RENT_BASIS_FIXED_ON_MISSING' : undefined;
	if (rentFixedOn > today) return 'RENT_BASIS_FIXED_ON_FUTURE';
}

/** Each refusal of a rent basis at its field (Fachreview 1524-1 V-2): every value optional, the Landesindex only with
 * its month and base (#1532), each with the day of the last Mietzinsfestsetzung */
export function rentBasisErrors(basis: Partial<RentBasis>, today: string): ErrorCode[] {
	const codes = {
		referenceRate: rateCode(basis),
		cpi: cpiCode(basis),
		cpiMonth: monthCode(basis),
		cpiBase:
			(basis.cpi || basis.cpiMonth) && !basis.cpiBase ? 'RENT_BASIS_CPI_BASE_MISSING' : undefined,
		rentFixedOn: fixedOnCode(basis, today)
	};
	return Object.entries(codes).flatMap(([field, code]) =>
		code ? [{ code, params: { field } }] : []
	);
}

/** Refuses a rent basis sent with a contract, as stored with the values sent; nothing of it sent: nothing to check */
export function checkRentBasis(
	today: string,
	sent: Partial<RentBasis>,
	stored: Partial<RentBasis> = {}
) {
	const given = Object.fromEntries(
		Object.entries(sent).filter(([key, value]) => key in rentBasisFields && value !== undefined)
	);
	if (!Object.keys(given).length) return;
	const errors = rentBasisErrors({ ...stored, ...given }, today);
	if (errors.length)
		throw new CodedError(errors[0].code, 'The rent basis is not valid', errors[0].params, errors);
}
