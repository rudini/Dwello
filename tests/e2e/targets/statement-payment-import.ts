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
export const unassignedCredits = target('nicht zugeordnete Gutschriften', (page) => page.getByTestId('payment-import-unassigned'));
export const paymentImportResult = target('Ergebnis der Übernahme', (page) => page.getByTestId('payment-import-result'));
