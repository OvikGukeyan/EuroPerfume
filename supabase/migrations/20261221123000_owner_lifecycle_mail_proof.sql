CREATE TABLE europerfume_internal.lifecycle_owner_mail_proof (
  id integer PRIMARY KEY CHECK (id = 1),
  recipient text CHECK (recipient IS NULL OR (length(recipient) <= 254 AND recipient ~ '^[A-Za-z0-9._+%-]+@gmail[.]com$')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at AND expires_at <= created_at + interval '2 hours'),
  cart_ru text NOT NULL DEFAULT 'pending' CHECK (cart_ru IN ('pending','claimed','accepted','failed','uncertain','expired')),
  restock_de text NOT NULL DEFAULT 'pending' CHECK (restock_de IN ('pending','claimed','accepted','failed','uncertain','expired'))
);
ALTER TABLE europerfume_internal.lifecycle_owner_mail_proof ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.lifecycle_owner_mail_proof FROM PUBLIC, anon, authenticated, service_role;
