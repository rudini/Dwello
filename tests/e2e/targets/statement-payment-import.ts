import { target } from '../screenplay/target';

export const paymentImportButton = target('Bankauszug hochladen', (page) => page.getByTestId('statements-import-button'));
export const bankStatementFileInput = target('Datei des Bankauszugs', (page) => page.getByTestId('payment-import-file-input'));
export const readBankStatementButton = target('Bankauszug lesen', (page) => page.getByTestId('payment-import-read-button'));
export const takeOverPaymentsButton = target('Zahlungen übernehmen', (page) => page.getByTestId('payment-import-confirm-button'));
export const paymentProposals = target('vorgeschlagene Zahlungen', (page) => page.getByTestId('payment-import-proposal'));
export const paymentProposalOf = (tenant: string) =>
	target(`vorgeschlagene Zahlung von ${tenant}`, (page) => page.getByTestId('payment-import-proposal').filter({ hasText: tenant }));
export const importedPaymentOf = (tenant: string) =>
	target(`bereits übernommene Zahlung von ${tenant}`, (page) => page.getByTestId('payment-import-imported').filter({ hasText: tenant }));
export const noProposal = target('kein Vorschlag', (page) => page.getByTestId('payment-import-empty'));
export const unassignedCredits = target('nicht zugeordnete Gutschriften', (page) => page.getByTestId('payment-import-unassigned'));
// what reading the file answered: the review, or the refusal at the file field
export const readResult = target('Ergebnis des Lesens', (page) =>
	page.getByTestId('payment-import-review').or(page.getByTestId('form-error'))
);
// a credit not assigned, by its amount, and what becomes of it (#1517)
export const unassignedCreditOf = (amount: string) =>
	target(`nicht zugeordnete Gutschrift über ${amount}`, (page) => page.getByTestId('payment-import-unassigned-credit').filter({ hasText: amount }));
export const unassignedCreditRows = target('nicht zugeordnete Gutschriften', (page) => page.getByTestId('payment-import-unassigned-credit'));
export const assignmentOf = (amount: string) =>
	target(`Zuordnung der Gutschrift über ${amount}`, (page) =>
		page.getByTestId('payment-import-unassigned-credit').filter({ hasText: amount }).getByTestId('payment-import-assignment')
	);
export const ignoredCredits = target('früher ignorierte Gutschriften', (page) => page.getByTestId('payment-import-ignored'));
// what becomes of a proposed payment (#1590): taken over, or left for later
export const proposalChoiceOf = (tenant: string) =>
	target(`Auswahl der Zahlung von ${tenant}`, (page) =>
		page.getByTestId('payment-import-proposal').filter({ hasText: tenant }).getByTestId('payment-import-proposal-choice')
	);
