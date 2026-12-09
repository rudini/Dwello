import { date, decimal, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { rentalContracts } from './schema';

/** Mietzinsdepot (#1518): «Hinterlegt», «Freigabe beantragt», «Freigegeben» */
export const DEPOSIT_STATUSES = ['held', 'release_requested', 'released'] as const;

// optional, at most one per rental contract; the state's day only for «Freigabe beantragt» and «Freigegeben»
export const contractDeposits = pgTable('contract_deposits', {
	contractId: uuid('contract_id')
		.primaryKey()
		.references(() => rentalContracts.id, { onDelete: 'cascade' }),
	amount: decimal('amount', { precision: 10, scale: 2 }).notNull(), // CHF
	bank: text('bank'),
	account: text('account'), // account or deposit number
	paidOn: date('paid_on'),
	status: text('status', { enum: DEPOSIT_STATUSES }).default('held').notNull(),
	statusOn: date('status_on')
});

export type ContractDeposit = typeof contractDeposits.$inferSelect;
