-- ============================================================================
-- Übergabeprotokoll (#1521): the PDF Dwello makes for a contract's Einzug or Auszug is a tenant's document like an
-- upload (type 'upload'); it records its contract and the kind of handover, so a later Einzug can find the Auszug
-- protocol of the previous contract (#1523). A deleted contract leaves the protocol with the tenant.
-- ============================================================================

ALTER TABLE documents ADD COLUMN contract_id UUID REFERENCES rental_contracts(id) ON DELETE SET NULL;
ALTER TABLE documents ADD COLUMN handover VARCHAR(10);
CREATE INDEX documents_contract_id_idx ON documents(contract_id);
