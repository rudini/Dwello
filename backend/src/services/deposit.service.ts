/**
 * Mietzinsdepot (#1518): the tenant's security per rental contract (Art. 257e OR), recorded and its state changed by
 * the landlord
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/connection';
import { contractDeposits } from '../db/deposit-schema';
import type { Deposit } from '../api/contract';
import { CodedError } from './coded-error';

/** The contract's Mietzinsdepot, or null when none is recorded */
export async function depositOf(contractId: string): Promise<Deposit | null> {
	const [deposit] = await db.select().from(contractDeposits).where(eq(contractDeposits.contractId, contractId));
	if (!deposit) return null;
	const { contractId: _, ...rest } = deposit;
	return rest;
}

/**
 * Records or replaces it; «Hinterlegt» has no day, «Freigabe beantragt» and «Freigegeben» need one, not before the day
 * it was paid in (Fachreview 1518-1 V-4)
 */
export async function setDeposit(contractId: string, deposit: Deposit): Promise<void> {
	const statusOn = deposit.status === 'held' ? null : deposit.statusOn;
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
