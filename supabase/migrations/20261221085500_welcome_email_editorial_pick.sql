-- One Vercel-only recommendation slot, not a coupon or an automation setting.
CREATE TABLE europerfume_internal.welcome_editorial_pick (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  product_id integer REFERENCES public."Product"(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE europerfume_internal.welcome_editorial_pick ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.welcome_editorial_pick FROM PUBLIC, anon, authenticated, service_role;
