-- 0009: the ledger is append-only (ADR 0004/0008). Corrections are new
-- compensating entries; UPDATE and DELETE are rejected by the database, so no
-- application bug can rewrite money history.

CREATE OR REPLACE FUNCTION forbid_ledger_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries are append-only: post a compensating entry instead';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_entries_append_only
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();
