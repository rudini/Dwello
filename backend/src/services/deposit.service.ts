/**
 * Mietzinsdepot (#1518): the tenant's security per rental contract (Art. 257e OR), recorded and its state changed by
 * the landlord
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { contractDeposits } from '../db/deposit-schema';
import type { Deposit } from '../api/contract';
import { CodedError } from './coded-error';
import { isRealDate } from './real-date';

/** The contract's Mietzinsdepot, or null when none is recorded */
export async function depositOf(contractId: string): Promise<Deposit | null> {
	const [deposit] = await db.select().from(contractDeposits).where(eq(contractDeposits.contractId, contractId));
	if (!deposit) return null;
	const { contractId: _, ...rest } = deposit;
	return rest;
}

/** Every recorded Mietzinsdepot by its contract, read with `query` (the data export's transaction) */
export async function depositsIn(query: Pick<typeof db, 'select'>): Promise<Map<string, Deposit>> {
	const rows = await query.select().from(contractDeposits);
	return new Map(rows.map(({ contractId, ...deposit }) => [contractId, deposit]));
}

/**
 * Records or replaces it; «Hinterlegt» has no day, «Freigabe beantragt» and «Freigegeben» need one, not before the day
 * it was paid in (Fachreview 1518-1 V-4)
 */
export async function setDeposit(contractId: string, deposit: Deposit): Promise<void> {
	const statusOn = deposit.status === 'held' ? null : deposit.statusOn;
	// a day that does not exist is no day before another (fallback review PR #1540)
	if (![deposit.paidOn, statusOn].every((day) => !day || isRealDate(day))) throw new Error('A deposit day does not exist');
	if (deposit.status !== 'held' && !statusOn) throw new Error('A released or requested deposit needs its day');
	if (statusOn && deposit.paidOn && statusOn < deposit.paidOn)
		throw new CodedError('DEPOSIT_DATE_BEFORE_PAID_IN', 'The release is before the day the deposit was paid in');
	const values = { ...deposit, statusOn };
	await db.insert(contractDeposits).values({ contractId, ...values }).onConflictDoUpdate({ target: contractDeposits.contractId, set: values });
}

/** Removes one recorded by mistake; nothing changes at the bank */
export async function removeDeposit(contractId: string): Promise<void> {
	await db.delete(contractDeposits).where(eq(contractDeposits.contractId, contractId));
}

/** Its cells in a row of the data export, its Stand in words; none without one */
export const depositCells = (deposit: Deposit | null, word: (status: Deposit['status']) => string) =>
	deposit
		? {
				depositAmount: deposit.amount,
				depositBank: deposit.bank,
				depositAccount: deposit.account,
				depositPaidOn: deposit.paidOn,
				depositStatus: word(deposit.status),
				depositStatusOn: deposit.statusOn
			}
		: {};

/** The column names of the data export in de, fr, it, en (Fachreview 1518-1) */
export const DEPOSIT_COLUMNS = {
	depositAmount: ['Mietzinsdepot', 'Garantie de loyer', 'Deposito di garanzia', 'Rent deposit'],
	depositBank: ['Bank des Mietzinsdepots', 'Banque de la garantie de loyer', 'Banca del deposito di garanzia', 'Bank of the rent deposit'],
	depositAccount: ['Konto- oder Depotnummer', 'Numéro de compte ou de dépôt', 'Numero di conto o di deposito', 'Account or deposit number'],
	depositPaidOn: ['Mietzinsdepot einbezahlt am', 'Garantie de loyer versée le', 'Deposito di garanzia versato il', 'Rent deposit paid in on'],
	depositStatus: ['Stand des Mietzinsdepots', 'État de la garantie de loyer', 'Stato del deposito di garanzia', 'Status of the rent deposit'],
	depositStatusOn: ['Freigabe beantragt oder freigegeben am', 'Libération demandée ou libérée le', 'Svincolo richiesto o svincolato il', 'Release requested or released on'],
} as const;

/** The Stand in words, in de, fr, it, en */
export const DEPOSIT_WORDS = {
	held: ['Hinterlegt', 'Déposée', 'Depositato', 'Deposited'],
	release_requested: ['Freigabe beantragt', 'Libération demandée', 'Svincolo richiesto', 'Release requested'],
	released: ['Freigegeben', 'Libérée', 'Svincolato', 'Released'],
} as const;
