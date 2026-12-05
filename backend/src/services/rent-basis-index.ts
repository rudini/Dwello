/** The rules of the Landesindex der Konsumentenpreise in a «Mietzinsgrundlage» (#1524, Fachreview 1524-1 V-2) */

export type RentBasis = Partial<Record<'referenceRate' | 'cpi' | 'cpiMonth' | 'cpiBase' | 'rentFixedOn', string | null>>;

const MONTH = /^\d{4}-(0[1-9]|1[0-2])-01$/; // a month as its first day
const DECIMAL = /^\d+(\.\d+)?$/;

/** Above 0 up to `upTo`, with at most `places` decimals as its column stores them; trailing zeros count as none */
export function fits(text: string, upTo: number, places: number) {
	const value = Number(text);
	return DECIMAL.test(text) && value > 0 && value <= upTo && Number(value.toFixed(places)) === value;
}

export function cpiCode({ cpi, cpiMonth }: RentBasis) {
	if (!cpi) return cpiMonth ? 'RENT_BASIS_CPI_MISSING' : undefined;
	// at most two decimals, as DECIMAL(7, 2) stores it (Fachreview 1524-2 V-9)
	if (!fits(cpi, 999.99, 2)) return 'RENT_BASIS_CPI';
}

export function monthCode({ cpi, cpiMonth, rentFixedOn }: RentBasis) {
	if (!cpiMonth) return cpi ? 'RENT_BASIS_CPI_MONTH_MISSING' : undefined;
	if (!MONTH.test(cpiMonth)) return 'RENT_BASIS_CPI_MONTH_INVALID';
	if (rentFixedOn && cpiMonth > rentFixedOn) return 'RENT_BASIS_CPI_MONTH_AFTER_FIXING';
}

// the Landesindex only with its base (#1532)
export function baseCode({ cpi, cpiMonth, cpiBase }: RentBasis) {
	if ((cpi || cpiMonth) && !cpiBase) return 'RENT_BASIS_CPI_BASE_MISSING';
}

