import { m } from '$lib/paraglide/messages';
import type { PaymentImportReview } from '../../../../backend/src/api/payment-import';
import { formatCurrency, formatDate } from '$lib/utils/format';

type Reason = PaymentImportReview['unassigned'][number]['reason'];
type Of = { number: string; tenant: string; rest: string; excess: string; date: string };

const texts: Record<Reason['code'], (of: Of) => string> = {
	above_rest: m.statements_import_reason_above_rest,
	paid: m.statements_import_reason_paid,
	paid_in_file: m.statements_import_reason_paid_in_file,
	paid_in_file_by_name: m.statements_import_reason_paid_in_file_by_name,
	replaced: m.statements_import_reason_replaced,
	not_open: m.statements_import_reason_not_open,
	before_period_end: m.statements_import_reason_before_period_end,
	future: () => m.statements_import_reason_future(),
	recorded: m.statements_import_reason_recorded,
	twice_in_file: m.statements_import_reason_twice_in_file,
	other_amount: m.statements_import_reason_other_amount,
	several: () => m.statements_import_reason_several(),
	none: () => m.statements_import_reason_none(),
	unknown_reference: () => m.statements_import_reason_unknown_reference(),
	batch: () => m.statements_import_reason_batch()
};

// another amount than the open one, more than it with how much more (fach-review 1517-2 V-11)
const textOf = ({ code, excess }: Reason) =>
	code === 'other_amount' && excess ? m.statements_import_reason_other_amount_above : texts[code];

/** Why Dwello did not assign a credit, with the statement it points to (#1517, fach-review 1517-1 V-3) */
export const reasonText = (reason: Reason) => {
	const { statementNumber, tenant, rest, excess, periodEnd } = reason;
	return textOf(reason)({
		number: statementNumber ?? '',
		tenant: tenant ?? '',
		rest: formatCurrency(Number(rest)),
		excess: formatCurrency(Number(excess)),
		date: periodEnd ? formatDate(periodEnd) : ''
	});
};
