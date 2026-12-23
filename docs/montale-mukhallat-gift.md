# Montale Mukhallat threshold gift (private rollout)
- Exact catalogue decant product ID 404 (EP-404), 2 ml. Retail product may remain unavailable; the owner confirmed a separate physical 20 ml gift stock. No stock or sales availability change is needed.
- First ten distinct qualifying checkout requests, one gift per normalized checkout email and any verified account email. Separate campaign/claim ledger, no automatic recycling cancelled allocations. Not a payment capture.
- Eligible merchandise after coupons and loyalty, excluding protected low-margin goods and shipping, at €100 inclusive. No stacking with Jardin coupons. Germany free shipping remains separate (current merchandise price BEFORE vouchers/points); no end to free shipping when gifts end.
- Real database row lock and atomic order + allocation + snapshot. If last gift was already quoted and lost, the order has not been submitted; explicit retry continues without it. Admin order, email and invoice read the same established immutable 0€ OrderPromotion snapshot. No public quota count.
- Migration `20261223150500_montale_mukhallat_gift.sql` creates an inactive row and narrowly extends the old check constraint, leaving all older campaigns/claims unchanged. Confirm exact product 404 is Montale/Mukhallat, onTap parent, before applying. Do not bypass blocked database access. Apply migration only with approved normal project CLI or Supabase connector in target project.
- Deploy tested code, verify production READY and public `GET /api/montale-gift` shows `{"state":"off"}`. Only then activate once, with owner authorization and the physical amount reserved:
```sql
UPDATE public."PallasGiftCampaign" AS g
SET enabled = true, "startsAt" = now()
WHERE g.id = 'montale-mukhallat-gift-2026' AND g."productId" = 404
  AND g.slots = 10 AND NOT g.enabled AND g."lastSlot" = 0
  AND NOT EXISTS (
    SELECT 1 FROM public."PallasGiftCampaign" old
    WHERE old.id <> g.id AND old.enabled AND old."lastSlot" < old.slots
      AND old."startsAt" <= now() AND (old."endsAt" IS NULL OR old."endsAt" > now())
  )
RETURNING g.id, g.enabled, g.slots, g."lastSlot";
```
A zero-row result is a blocker; inspect exact cause rather than repeating or changing an old campaign without separate approval. Stop only Montale if needed by setting its enabled false, preserving allocated gifts. Smoke-test public status and RU/DE home+terms on desktop/mobile, cart display only; never submit a real order. Local tests use fictional data and in-memory PostgreSQL. Real independent concurrent production sessions and live invoice/checkout remain untested until safe scoped QA is available.
