import { Count, Enabled, Text } from '../screenplay/questions';
import { successToast } from '../targets/form';
import {
	importedPaymentOf,
	paymentProposalOf,
	paymentProposals,
	readBankStatementButton,
	unassignedCredits
} from '../targets/statement-payment-import';

export const proposedPaymentOf = (tenant: string) => Text.of(paymentProposalOf(tenant));
export const proposedPaymentCount = Count.of(paymentProposals);
export const alreadyImportedPaymentOf = (tenant: string) => Text.of(importedPaymentOf(tenant));
export const unassignedCreditsText = Text.of(unassignedCredits);
// after taking over, the statements list confirms it (fach-review 1516-1 V-7)
export const paymentImportResultText = Text.of(successToast);
export const readingPossible = Enabled.of(readBankStatementButton);
