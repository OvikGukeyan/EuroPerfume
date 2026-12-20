-- Keep the existing public, welcome and December subscriber policy forms valid.
-- Admit only the canonical account-bound, single-use, non-expiring Jardin form.
BEGIN;
SET LOCAL lock_timeout = '2s';
ALTER TABLE public."CouponPolicy"
  DROP CONSTRAINT "CouponPolicy_kind_check",
  ADD CONSTRAINT "CouponPolicy_kind_check" CHECK (
    kind IN ('WELCOME', 'PER_ACCOUNT', 'UNLIMITED')
    OR (code ~ '^EPDEC10-[0-9A-F]{20}$' AND kind ~ '^SUBSCRIBER:[1-9][0-9]*$')
    OR (
      code ~ '^JARDIN-[0-9A-F]{20}$'
      AND kind ~ '^JARDIN:[1-9][0-9]*$'
      AND "perUserLimit" = 1
      AND "globalLimit" IS NOT NULL AND "globalLimit" = 1
      AND "endsAt" IS NULL
      AND "validDaysAfterVerification" IS NULL
    )
  );
COMMIT;
