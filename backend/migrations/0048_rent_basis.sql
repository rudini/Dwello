-- ============================================================================
-- #1524 (#1514): «Mietzinsgrundlage» of the last Mietzinsfestsetzung on the Mietvertrag. The unused
-- reference_index becomes the Referenzzinssatz (decided in #1514); the Landesindex der Konsumentenpreise with its
-- month and the day of the fixing are new.
-- ============================================================================

ALTER TABLE rental_contracts RENAME COLUMN reference_index TO reference_rate;
ALTER TABLE rental_contracts ADD COLUMN rent_basis_cpi DECIMAL(7, 2);
ALTER TABLE rental_contracts ADD COLUMN rent_basis_cpi_month DATE;
ALTER TABLE rental_contracts ADD COLUMN rent_fixed_on DATE;
