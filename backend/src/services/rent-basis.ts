import { rentalContracts } from '../db/schema';
import { CodedError, type ErrorCode } from './coded-error';
import { baseCode, cpiCode, fixedOnCode, monthCode, rateCode } from './rent-basis-codes';

/** «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524), as the contract's API answers it */
export const rentBasisFields = {
	referenceRate: rentalContracts.referenceRate,
	cpi: rentalContracts.cpi,
	cpiMonth: rentalContracts.cpiMonth,
	cpiBase: rentalContracts.cpiBase,
	rentFixedOn: rentalContracts.rentFixedOn
};

type Field = keyof typeof rentBasisFields;
type RentBasis = Record<Field, string | null>;
const FIELDS = Object.keys(rentBasisFields) as Field[];

/** The rent basis of a contract row */
export const rentBasisOf = ({ referenceRate, cpi, cpiMonth, cpiBase, rentFixedOn }: RentBasis): RentBasis => ({
	referenceRate,
	cpi,
	cpiMonth,
	cpiBase,
	rentFixedOn
});

/** Each refusal of a rent basis at its field (Fachreview 1524-1 V-2); every value is optional */
export function rentBasisErrors(basis: Partial<RentBasis>, today: string): ErrorCode[] {
	const codes = {
		referenceRate: rateCode(basis),
		cpi: cpiCode(basis),
		cpiMonth: monthCode(basis),
		cpiBase: baseCode(basis),
		rentFixedOn: fixedOnCode(basis, today)
	};
	return Object.entries(codes).flatMap(([field, code]) => (code ? [{ code, params: { field } }] : []));
}

/** Refuses a rent basis sent with a contract, as stored with the values sent; nothing of it sent: nothing to check */
export function checkRentBasis(today: string, sent: Partial<RentBasis>, stored: Partial<RentBasis> = {}) {
	if (FIELDS.every((field) => sent[field] === undefined)) return;
	const errors = rentBasisErrors({ ...stored, ...sent }, today);
	if (errors.length) throw new CodedError(errors[0].code, 'The rent basis is not valid', errors[0].params, errors);
}
