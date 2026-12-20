-- Deliberately isolated from Prisma models and public API tables.
CREATE SCHEMA IF NOT EXISTS "europerfume_internal";
CREATE TABLE "europerfume_internal"."jardin_pool" (
  "percentage" INTEGER PRIMARY KEY,
  "remaining" INTEGER NOT NULL,
  CHECK (("percentage"=5 AND "remaining" BETWEEN 0 AND 50)
      OR ("percentage"=10 AND "remaining" BETWEEN 0 AND 10)
      OR ("percentage"=15 AND "remaining" BETWEEN 0 AND 5))
);
INSERT INTO "europerfume_internal"."jardin_pool" VALUES (5,50),(10,10),(15,5);
CREATE TABLE "europerfume_internal"."jardin_intent" (
  "user_id" INTEGER PRIMARY KEY REFERENCES public."User"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE "europerfume_internal"."jardin_award" (
  "user_id" INTEGER PRIMARY KEY REFERENCES public."User"("id") ON DELETE CASCADE,
  "percentage" INTEGER NOT NULL CHECK ("percentage" IN (5,10,15)),
  "code" TEXT UNIQUE NOT NULL REFERENCES public."PromoCode"("code") ON DELETE RESTRICT,
  "redeemed_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE "europerfume_internal"."jardin_outbox" (
  "user_id" INTEGER PRIMARY KEY REFERENCES "europerfume_internal"."jardin_award"("user_id") ON DELETE CASCADE,
  "recipient" TEXT NOT NULL,
  "locale" TEXT NOT NULL CHECK ("locale" IN ('de','ru')),
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "html" TEXT NOT NULL,
  "promotional_body" TEXT,
  "promotional_html" TEXT,
  "lease_until" TIMESTAMPTZ,
  "first_attempt_at" TIMESTAMPTZ,
  "accepted_at" TIMESTAMPTZ,
  "provider_id" TEXT,
  "captured_at" TIMESTAMPTZ
);
ALTER TABLE europerfume_internal.jardin_pool ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.jardin_intent ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.jardin_award ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.jardin_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.jardin_pool, europerfume_internal.jardin_intent,
  europerfume_internal.jardin_award, europerfume_internal.jardin_outbox FROM PUBLIC, anon, authenticated, service_role;
