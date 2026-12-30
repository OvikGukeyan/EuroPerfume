-- Separate password reset credentials from retained account-verification records.
-- No existing verification token, consent or user is changed by this migration.
CREATE TABLE europerfume_internal.password_reset (
 user_id integer PRIMARY KEY REFERENCES public."User"(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
 password_fingerprint text NOT NULL CHECK (password_fingerprint ~ '^[0-9a-f]{64}$'),
 created_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL CHECK (expires_at > created_at)
);
ALTER TABLE europerfume_internal.password_reset ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.password_reset FROM PUBLIC, anon, authenticated, service_role;
