-- Prepared only. This migration introduces a fresh dormant campaign, never changes old claims or stock.
-- Preserve the existing five-ml constraint on every historical campaign.
ALTER TABLE public."PallasGiftClaim"
  DROP CONSTRAINT "PallasGiftClaim_giftMl_check",
  ADD CONSTRAINT "PallasGiftClaim_giftMl_check"
    CHECK ("giftMl" = CASE WHEN "campaignId" = 'montale-mukhallat-gift-2026' THEN 2 ELSE 5 END);

DO $$
DECLARE gift_id integer;
DECLARE promo_id constant text := '2cef63f4-4c7f-4fa7-8fa4-614acd08f459';
BEGIN
  SELECT p.id INTO STRICT gift_id
  FROM public."Product" p
  JOIN public."ProductGroup" g ON g.id = p."productGroupId"
  JOIN public."Brand" b ON b.id = p."brandId"
  WHERE p.id = 404 AND lower(btrim(p.name)) = 'mukhallat'
    AND lower(btrim(b.name)) = 'montale' AND p."bottleParentId" IS NULL AND g."onTap" IS TRUE;
  INSERT INTO public."Promotion" (id, slug, "titleRu", "titleDe", active, "requiredMl", "giftMl", "giftProductId", "updatedAt")
  VALUES (promo_id, 'montale-mukhallat-gift-2026', 'Подарок к заказу', 'Geschenk zur Bestellung', false, 0, 2, gift_id, now());
  INSERT INTO public."PallasGiftCampaign" (id, "promotionId", "productId", slots, enabled)
  VALUES ('montale-mukhallat-gift-2026', promo_id, gift_id, 10, false);
END $$;
