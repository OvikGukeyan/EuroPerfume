ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "promotionExcluded" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Product" SET "promotionExcluded"=true, "discountPrice"=NULL,
"dayOfferStartsAt"=NULL,"dayOfferEndsAt"=NULL
WHERE "bottleParentId" IS NOT NULL AND (
 ("brandId"=(SELECT id FROM "Brand" WHERE name='Amouage' LIMIT 1) AND trim(name) ILIKE '%Guidance · Originalflakon%')
 OR ("brandId"=(SELECT id FROM "Brand" WHERE name='Hormone Paris' LIMIT 1) AND name ILIKE '%This Is Not GABA · Originalflakon%')
);