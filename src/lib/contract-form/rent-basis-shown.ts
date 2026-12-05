import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import { formatDate } from '../utils/format';
import type { Stored } from './rent-basis';

// a stored decimal with at least `places` decimals: "1.7500" -> "1.75", "100.00" -> "100.0"
const decimals = (stored: string, places: number) => {
	const [whole, fraction = ''] = String(Number(stored)).split('.');
	return `${whole}.${fraction.padEnd(places, '0')}`;
};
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
