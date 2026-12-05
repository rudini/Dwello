-- ============================================================================
-- Mietzinsdepot (#1518): the tenant's security per rental contract (Art. 257e OR), optional: the amount, bank,
-- account or deposit number, the day it was paid in, and its state («Hinterlegt», «Freigabe beantragt»,
-- «Freigegeben») with the day of the last two.
-- ============================================================================

CREATE TABLE contract_deposits (
	contract_id UUID PRIMARY KEY REFERENCES rental_contracts(id) ON DELETE CASCADE,
	amount DECIMAL(10,2) NOT NULL,
	bank TEXT,
	account TEXT,
	paid_on DATE,
	status TEXT NOT NULL DEFAULT 'held',
	status_on DATE,
	CONSTRAINT contract_deposits_status_check
		CHECK (status IN ('held', 'release_requested', 'released') AND (status = 'held') = (status_on IS NULL))
);
