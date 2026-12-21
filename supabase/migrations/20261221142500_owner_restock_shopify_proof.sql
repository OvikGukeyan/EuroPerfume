CREATE TABLE europerfume_internal.lifecycle_owner_restock_shopify_proof (
  id integer PRIMARY KEY CHECK (id = 1),
  recipient text CHECK (recipient IS NULL OR (length(recipient) <= 254 AND recipient ~ '^[A-Za-z0-9._+%-]+@gmail[.]com$')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at AND expires_at <= created_at + interval '2 hours'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','claimed','accepted','failed','uncertain','expired')),
  claimed_at timestamptz
);
ALTER TABLE europerfume_internal.lifecycle_owner_restock_shopify_proof ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.lifecycle_owner_restock_shopify_proof FROM PUBLIC, anon, authenticated, service_role;
