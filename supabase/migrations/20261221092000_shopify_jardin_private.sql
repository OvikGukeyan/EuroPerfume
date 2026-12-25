-- Shopify promotion only. Existing Vercel coupon pools and mail remain untouched.
CREATE SCHEMA IF NOT EXISTS europerfume_shopify_jardin;
REVOKE ALL ON SCHEMA europerfume_shopify_jardin FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE europerfume_shopify_jardin.control (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  active boolean NOT NULL DEFAULT false,
  window_starts_at timestamptz NOT NULL DEFAULT now(),
  window_ends_at timestamptz,
  email_window_limit integer NOT NULL DEFAULT 0 CHECK (email_window_limit BETWEEN 0 AND 1000)
);
INSERT INTO europerfume_shopify_jardin.control(singleton) VALUES (true);
CREATE TABLE europerfume_shopify_jardin.claims (
  token uuid PRIMARY KEY,
  client_id uuid NOT NULL,
  customer_id text,
  locale text NOT NULL CHECK (locale IN ('de','en','ru')),
  percentage integer NOT NULL CHECK (percentage IN (5,10,15)),
  phase text NOT NULL DEFAULT 'held' CHECK (phase IN ('held','minting','awarded')),
  delivery text NOT NULL DEFAULT 'waiting' CHECK (delivery IN ('waiting','dispatching','accepted','unknown','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  bound_at timestamptz,
  lease_until timestamptz,
  code text UNIQUE,
  discount_id text,
  CHECK ((phase='held' AND code IS NULL AND bound_at IS NULL) OR
         (phase<>'held' AND customer_id IS NOT NULL AND code IS NOT NULL AND bound_at IS NOT NULL)),
  CHECK (phase<>'awarded' OR discount_id IS NOT NULL)
);
CREATE UNIQUE INDEX shopify_jardin_single_award ON europerfume_shopify_jardin.claims(customer_id) WHERE phase<>'held';
CREATE INDEX shopify_jardin_active_holds ON europerfume_shopify_jardin.claims(client_id,expires_at) WHERE phase='held';
CREATE INDEX shopify_jardin_customer_lookup ON europerfume_shopify_jardin.claims(customer_id,expires_at);
ALTER TABLE europerfume_shopify_jardin.control ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_shopify_jardin.claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_shopify_jardin.control,europerfume_shopify_jardin.claims FROM PUBLIC, anon, authenticated, service_role;
