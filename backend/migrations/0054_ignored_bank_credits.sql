-- #1517: the credits of a bank statement the Liegenschaftsverwalter ignored, so the next upload does not list them again;
-- the bank's reference (without one, an HMAC key of the credit), booking date and amount, never the payer's name
CREATE TABLE ignored_bank_credits (
	bank_ref VARCHAR(100) PRIMARY KEY,
	booking_date DATE NOT NULL,
	amount DECIMAL(12, 2) NOT NULL,
	ignored_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
