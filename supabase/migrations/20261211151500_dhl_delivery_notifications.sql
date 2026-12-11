-- Private forward-only DHL status and mail delivery ledger. No raw DHL payloads,
-- recipient details or tracking numbers are copied into these tables.
CREATE TABLE europerfume_internal.dhl_delivery_control (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled_from timestamptz,
  last_slot timestamptz,
  paused_until timestamptz
);
INSERT INTO europerfume_internal.dhl_delivery_control (singleton) VALUES (true);
CREATE TABLE europerfume_internal.dhl_delivery_check (
  shipment_id integer PRIMARY KEY REFERENCES public."Shipment"(id) ON DELETE CASCADE,
  checked_at timestamptz NOT NULL,
  observed_at timestamptz,
  carrier_status text CHECK (carrier_status IN ('pre-transit','transit','delivered','failure'))
);
CREATE TABLE europerfume_internal.dhl_delivery_email (
  shipment_id integer NOT NULL REFERENCES public."Shipment"(id) ON DELETE CASCADE,
  stage text NOT NULL CHECK (stage IN ('in_transit','delivered')),
  started_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  provider_id text,
  PRIMARY KEY (shipment_id, stage),
  CHECK ((sent_at IS NULL) = (provider_id IS NULL))
);
ALTER TABLE europerfume_internal.dhl_delivery_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.dhl_delivery_check ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.dhl_delivery_email ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.dhl_delivery_control, europerfume_internal.dhl_delivery_check, europerfume_internal.dhl_delivery_email FROM PUBLIC, anon, authenticated, service_role;
