-- Temporary guest reveals reserve a real slot, not a coupon or an email.
CREATE TABLE europerfume_internal.jardin_guest_hold (
  ticket_hash text PRIMARY KEY CHECK (ticket_hash ~ '^[0-9a-f]{64}$'),
  network_hash text CHECK (network_hash IS NULL OR network_hash ~ '^[0-9a-f]{64}$'),
  user_id integer UNIQUE REFERENCES public."User"(id) ON DELETE SET NULL,
  percentage integer NOT NULL REFERENCES europerfume_internal.jardin_pool(percentage),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'held' CHECK (state IN ('held','released','consumed')),
  CHECK (expires_at>created_at)
);
CREATE INDEX jardin_guest_hold_expiry ON europerfume_internal.jardin_guest_hold(expires_at) WHERE state='held';
CREATE INDEX jardin_guest_hold_network ON europerfume_internal.jardin_guest_hold(network_hash,created_at) WHERE network_hash IS NOT NULL;
ALTER TABLE europerfume_internal.jardin_guest_hold ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.jardin_guest_hold FROM PUBLIC, anon, authenticated, service_role;
