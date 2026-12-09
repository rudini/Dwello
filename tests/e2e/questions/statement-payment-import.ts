import { Count, Enabled, Text } from '../screenplay/questions';
import { successToast } from '../targets/form';
import {
	ignoredCredits,
	noProposal,
	importedPaymentOf,
	paymentProposalOf,
	paymentProposals,
	readBankStatementButton,
	takeOverPaymentsButton,
	unassignedCreditOf,
	unassignedCreditRows,
	unassignedCredits
} from '../targets/statement-payment-import';

export const proposedPaymentOf = (tenant: string) => Text.of(paymentProposalOf(tenant));
export const proposedPaymentCount = Count.of(paymentProposals);
// what Dwello says when it proposes nothing, by whether credits wait below (fach-review 1517-2 V-13)
export const noProposalText = Text.of(noProposal);
export const alreadyImportedPaymentOf = (tenant: string) => Text.of(importedPaymentOf(tenant));
export const unassignedCreditsText = Text.of(unassignedCredits);
// after taking over, the statements list confirms it (fach-review 1516-1 V-7)
export const paymentImportResultText = Text.of(successToast);
export const readingPossible = Enabled.of(readBankStatementButton);
// a credit not assigned with its amount, payer, text and why (#1517)
export const unassignedCreditText = (amount: string) => Text.of(unassignedCreditOf(amount));
export const unassignedCreditCount = Count.of(unassignedCreditRows);
export const ignoredCreditsText = Text.of(ignoredCredits);
// the label of «Zahlungen übernehmen»: with the number and sum of the payments it records (#1590)
export const takeOverButtonText = Text.of(takeOverPaymentsButton);
