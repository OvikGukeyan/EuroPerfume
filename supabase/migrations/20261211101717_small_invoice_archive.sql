-- Original PDFs for anonymous domestic pickup, independent of order invoices.
CREATE TABLE europerfume_internal.small_invoice (
  id uuid PRIMARY KEY,
  reference text NOT NULL UNIQUE CHECK (reference ~ '^KB-20[0-9]{2}-[A-F0-9]{32}$'),
  issued_at timestamptz NOT NULL,
  supply_date date NOT NULL,
  payment_date date NOT NULL,
  gross_cents integer NOT NULL CHECK (gross_cents BETWEEN 1 AND 25000),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  pdf bytea NOT NULL CHECK (octet_length(pdf) BETWEEN 5 AND 5242880),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  actor_id integer NOT NULL CHECK (actor_id > 0),
  CHECK (supply_date <= (issued_at AT TIME ZONE 'Europe/Berlin')::date),
  CHECK (payment_date <= (issued_at AT TIME ZONE 'Europe/Berlin')::date)
);
CREATE INDEX small_invoice_issued_at_idx ON europerfume_internal.small_invoice (issued_at DESC, id);
ALTER TABLE europerfume_internal.small_invoice ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.small_invoice FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER small_invoice_immutable BEFORE UPDATE OR DELETE ON europerfume_internal.small_invoice
FOR EACH ROW EXECUTE FUNCTION public.reject_invoice_ledger_mutation();
