-- Add only the new account-bound, one-time holiday campaign. Preserve earlier forms.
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
    OR (
      code ~ '^EPXMAS11-[0-9A-F]{20}$'
      AND kind ~ '^SUBSCRIBER:[1-9][0-9]*$'
      AND "perUserLimit" = 1
      AND "globalLimit" IS NOT NULL AND "globalLimit" = 1
      AND "startsAt" IS NOT NULL AND "endsAt" IS NOT NULL AND "endsAt" > "startsAt"
      AND "validDaysAfterVerification" IS NULL
    )
  );
COMMIT;
