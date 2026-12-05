import { m } from '$lib/paraglide/messages';
import { FRANCS } from '$lib/contract-form';
import { formatDate, plainAmount } from '$lib/utils/format';

/**
 * Mietzinsdepot (#1518): for residential premises at most three Monatszinse (Art. 257e Abs. 2 OR), measured on the
 * Monatlich total of today (Fachreview 1518-1). The limit when the amount exceeds it, else null; none without a total
 */
export function exceededDepositLimit(amount: number, monthlyTotal: number): number | null {
	const limit = Math.round(monthlyTotal * 300) / 100;
	return limit > 0 && amount > limit ? limit : null;
}

/** The Stand as the contract page shows it, with its day; «Hinterlegt seit» the day it was paid in */
export function depositStatusText(deposit: {
	status: string;
	statusOn: string | null;
	paidOn: string | null;
}) {
	const date = formatDate(deposit.statusOn ?? '');
	if (deposit.status === 'released') return m.contracts_deposit_shown_released({ date });
	if (deposit.status === 'release_requested') return m.contracts_deposit_shown_requested({ date });
	return deposit.paidOn
		? m.contracts_deposit_shown_held_since({ date: formatDate(deposit.paidOn) })
		: m.contracts_deposit_shown_held();
}

/** What the dialog says at its fields before sending: an amount in francs above 0, the day of a Stand other than «Hinterlegt» */
export function depositErrors(amount: string, status: string, statusOn: string) {
	const typed = plainAmount(amount);
	const missingDay =
		status === 'released'
			? m.contracts_deposit_error_released_on()
			: m.contracts_deposit_error_requested_on();
	return {
		amount: FRANCS.test(typed) && Number(typed) > 0 ? '' : m.contracts_deposit_error_amount(),
		statusOn: status === 'held' || statusOn ? '' : missingDay
	};
}
