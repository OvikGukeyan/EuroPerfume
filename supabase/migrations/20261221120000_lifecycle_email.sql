-- Service-email requests, not newsletter enrollment or historic cart/favorite backfill.
CREATE SCHEMA IF NOT EXISTS europerfume_internal;
CREATE TABLE europerfume_internal.lifecycle_email (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('cart','restock')),
  cart_id integer REFERENCES public."Cart"(id) ON DELETE SET NULL,
  product_id integer REFERENCES public."Product"(id) ON DELETE SET NULL,
  cart_revision text CHECK (cart_revision IS NULL OR cart_revision ~ '^[0-9a-f]{64}$'),
  locale text NOT NULL CHECK (locale IN ('de','ru')),
  status text NOT NULL DEFAULT 'waiting' CHECK
    (status IN ('waiting','leased','sending','accepted','captured','cancelled','expired','failed','uncertain')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  eligible_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  lease_at timestamptz,
  attempt_at timestamptz,
  completed_at timestamptz,
  failure_code text CHECK (failure_code IN ('rate-limited','provider-rejected','provider-unavailable','invalid-receipt','transport-unknown','worker-interrupted','internal')),
  provider_id text CHECK (provider_id IS NULL OR length(provider_id) <= 128),
  CHECK (expires_at > eligible_at)
);
CREATE UNIQUE INDEX lifecycle_one_cart_per_user ON europerfume_internal.lifecycle_email(user_id)
  WHERE kind='cart' AND status IN ('waiting','leased','sending');
CREATE UNIQUE INDEX lifecycle_one_user_per_cart ON europerfume_internal.lifecycle_email(cart_id)
  WHERE kind='cart' AND status IN ('waiting','leased','sending');
CREATE UNIQUE INDEX lifecycle_one_restock_per_product ON europerfume_internal.lifecycle_email(user_id, product_id)
  WHERE kind='restock' AND status IN ('waiting','leased','sending');
CREATE INDEX lifecycle_email_queue ON europerfume_internal.lifecycle_email(eligible_at, id) WHERE status='waiting';
CREATE INDEX lifecycle_email_report ON europerfume_internal.lifecycle_email(requested_at, kind, status);
CREATE INDEX lifecycle_email_user_history ON europerfume_internal.lifecycle_email(user_id,kind,requested_at);
ALTER TABLE europerfume_internal.lifecycle_email ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.lifecycle_email FROM PUBLIC, anon, authenticated, service_role;
