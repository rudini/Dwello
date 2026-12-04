import { Count, Text } from '../screenplay/questions';
import {
	importedPaymentOf,
	paymentImportResult,
	paymentProposalOf,
	paymentProposals,
	unassignedCredits
} from '../targets/statement-payment-import';

export const proposedPaymentOf = (tenant: string) => Text.of(paymentProposalOf(tenant));
export const proposedPaymentCount = Count.of(paymentProposals);
export const alreadyImportedPaymentOf = (tenant: string) => Text.of(importedPaymentOf(tenant));
export const unassignedCreditsText = Text.of(unassignedCredits);
export const paymentImportResultText = Text.of(paymentImportResult);
