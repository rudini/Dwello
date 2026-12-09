/** The rules of a «Mietzinsgrundlage» (#1524, Fachreview 1524-1 V-2): each gives the code its field is refused with */
import { fits, type RentBasis } from './rent-basis-index';

export { baseCode, cpiCode, monthCode } from './rent-basis-index';

const QUARTERS_FROM = '2010-01-01'; // Referenzzinssatz in Viertelprozenten (Art. 12a VMWG), Fachreview 1524-1 V-2

export function rateCode({ referenceRate, rentFixedOn }: RentBasis) {
	if (!referenceRate) return undefined;
	if (!fits(referenceRate, 10, 3)) return 'RENT_BASIS_RATE';
	const quarters = Number.isInteger(Number(referenceRate) * 4);
	if (!quarters && (rentFixedOn ?? '') >= QUARTERS_FROM) return 'RENT_BASIS_RATE_STEP';
}

// every value with the day of the last Mietzinsfestsetzung, which is not in the future
export function fixedOnCode(basis: RentBasis, today: string) {
	const { referenceRate, cpi, cpiMonth, cpiBase, rentFixedOn } = basis;
	if (!rentFixedOn) return referenceRate || cpi || cpiMonth || cpiBase ? 'RENT_BASIS_FIXED_ON_MISSING' : undefined;
	if (rentFixedOn > today) return 'RENT_BASIS_FIXED_ON_FUTURE';
}

