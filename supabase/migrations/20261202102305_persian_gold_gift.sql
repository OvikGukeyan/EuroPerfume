-- Keep the disabled Argos campaign and its existing claims unchanged.
ALTER TABLE public."PallasGiftCampaign"
  DROP CONSTRAINT "PallasGiftCampaign_slots_check",
  ADD CONSTRAINT "PallasGiftCampaign_slots_check"
    CHECK (slots = CASE WHEN id = 'persian-gold-gift-2026' THEN 6 ELSE 10 END);

DO $$
DECLARE gift_id integer;
DECLARE promo_id constant text := 'db658bc0-925d-474d-acea-a086495dbfe5';
BEGIN
  SELECT p.id INTO STRICT gift_id
  FROM public."Product" p
  JOIN public."ProductGroup" g ON g.id = p."productGroupId"
  JOIN public."Brand" b ON b.id = p."brandId"
  WHERE lower(btrim(p.name)) = 'the persian gold'
    AND lower(btrim(b.name)) = 'attar collection'
    AND p."bottleParentId" IS NULL AND g."onTap" IS TRUE;
  INSERT INTO public."Promotion" (id, slug, "titleRu", "titleDe", active, "requiredMl", "giftMl", "giftProductId", "updatedAt")
  VALUES (promo_id, 'persian-gold-gift-2026', 'Подарок к заказу', 'Geschenk zur Bestellung', false, 0, 5, gift_id, now());
  INSERT INTO public."PallasGiftCampaign" (id, "promotionId", "productId", slots, enabled)
  VALUES ('persian-gold-gift-2026', promo_id, gift_id, 6, false);
END $$;
