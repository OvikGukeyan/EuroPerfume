-- Keep records linked to orders and invoices; prevent re-listing through import,
-- stock adjustments, or the admin. Look up the brand instead of using a DB ID.
CREATE OR REPLACE FUNCTION public.keep_archived_louis_vuitton_off_sale()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF (NEW.available OR NEW."allowBackorder") AND EXISTS (
    SELECT 1 FROM public."Brand" AS brand
    WHERE brand.id = NEW."brandId"
      AND pg_catalog.regexp_replace(pg_catalog.lower(brand.name), '[^a-z]', '', 'g') = 'louisvuitton'
  ) THEN
    NEW.available := false;
    NEW."allowBackorder" := false;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.keep_archived_louis_vuitton_off_sale() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER keep_archived_louis_vuitton_off_sale
BEFORE INSERT OR UPDATE OF available, "allowBackorder", "brandId"
ON public."Product"
FOR EACH ROW EXECUTE FUNCTION public.keep_archived_louis_vuitton_off_sale();

-- Normally zero rows. The transaction also covers anything enabled during rollout.
UPDATE public."Product" AS product
SET available = false, "allowBackorder" = false
FROM public."Brand" AS brand
WHERE product."brandId" = brand.id
  AND pg_catalog.regexp_replace(pg_catalog.lower(brand.name), '[^a-z]', '', 'g') = 'louisvuitton'
  AND (product.available OR product."allowBackorder");
