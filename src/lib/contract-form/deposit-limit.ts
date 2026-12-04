/**
 * Mietzinsdepot (#1518): for residential premises at most three Monatszinse (Art. 257e Abs. 2 OR), measured on the
 * Monatlich total of today (Fachreview 1518-1). The limit when the amount exceeds it, else null; none without a total
 */
export function exceededDepositLimit(amount: number, monthlyTotal: number): number | null {
	const limit = Math.round(monthlyTotal * 300) / 100;
	return limit > 0 && amount > limit ? limit : null;
}
