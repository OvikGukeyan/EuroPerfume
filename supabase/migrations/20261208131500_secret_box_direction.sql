BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE public."CartItem" ADD COLUMN IF NOT EXISTS "secretBoxDirection" text
  CHECK ("secretBoxDirection" IS NULL OR ("productId" = 251 AND "secretBoxDirection" IN ('men', 'women', 'unisex')));
ALTER TABLE public."OrderItem" ADD COLUMN IF NOT EXISTS "secretBoxDirection" text
  CHECK ("secretBoxDirection" IS NULL OR ("productId" = 251 AND "secretBoxDirection" IN ('men', 'women', 'unisex')));
COMMIT;
