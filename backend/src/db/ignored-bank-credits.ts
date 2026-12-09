import { date, decimal, pgTable, timestamp, varchar } from 'drizzle-orm/pg-core';

// Gutschriften of a bank statement the Liegenschaftsverwalter ignored (#1517): the bank's reference, without one an HMAC
// key of the credit, booking date and amount; never the payer's name (fach-review 1517-1 R-1)
export const ignoredBankCredits = pgTable('ignored_bank_credits', {
	bankRef: varchar('bank_ref', { length: 100 }).primaryKey(),
	bookingDate: date('booking_date').notNull(),
	amount: decimal('amount', { precision: 12, scale: 2 }).notNull(),
	ignoredAt: timestamp('ignored_at', { withTimezone: true }).defaultNow().notNull()
});
