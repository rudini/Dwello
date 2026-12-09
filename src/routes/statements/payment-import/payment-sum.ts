import { m } from '$lib/paraglide/messages';
import { formatCurrency } from '$lib/utils/format';
import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';

// What «Zahlungen übernehmen» records with these choices (#1590): the proposals not left for later and the credits
// assigned to a statement, an overpayment's open amount instead of the credit; ignored and undecided credits not
function paymentsToRecord(review: PaymentImportReview, choices: Record<string, string>) {
	const amounts = [
		...review.proposals
			.filter(({ bankRef }) => choices[bankRef ?? ''] !== 'later')
			.map(({ amount }) => amount),
		...review.unassigned.flatMap(({ key, amount, options }) => {
			const option = options.find(({ value }) => value === choices[key]);
			return option ? [option.kind === 'rest' ? option.rest : amount] : [];
		})
	];
	const rappen = amounts.reduce((sum, amount) => sum + Math.round(Number(amount) * 100), 0);
	return { count: amounts.length, total: rappen / 100 };
}

// the label of «Zahlungen übernehmen»: with number and sum of what it records, as «Zahlungen übernehmen» without any
export function confirmLabel(review: PaymentImportReview, choices: Record<string, string>) {
	const { count, total } = paymentsToRecord(review, choices);
	const amount = formatCurrency(total);
	if (count === 1) return m.statements_import_confirm_one({ amount });
	return count
		? m.statements_import_confirm_many({ count, amount })
		: m.statements_import_confirm();
}
