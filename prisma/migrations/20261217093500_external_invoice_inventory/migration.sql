-- Inventory handling is historical: existing order lines keep the old behavior.
ALTER TABLE public."OrderItem"
  ADD COLUMN "externalInvoiceOnly" boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.bottle_order_quantity()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE sku integer; delta integer;
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW."externalInvoiceOnly" IS DISTINCT FROM OLD."externalInvoiceOnly" THEN
      RAISE EXCEPTION 'Cannot change inventory handling of an order line';
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN
    IF OLD."externalInvoiceOnly" THEN RETURN NULL; END IF;
  ELSIF NEW."externalInvoiceOnly" THEN
    IF NOT EXISTS (
      SELECT 1 FROM public."Order" o
      WHERE o.id=NEW."orderId" AND o.token LIKE 'manual-invoice:%'
        AND o."shippingMethod"='BILLING_ADDRESS' AND o."userId" IS NULL
    ) THEN
      RAISE EXCEPTION 'Only external invoices may skip stock deductions';
    END IF;
    RETURN NULL;
  END IF;
  IF TG_OP='DELETE' THEN
    sku:=OLD."productId"; delta:=-OLD.quantity;
  ELSE
    sku:=NEW."productId";
    IF TG_OP='UPDATE' AND OLD."productId" <> sku THEN
      IF EXISTS (SELECT 1 FROM public."Product" WHERE id IN (sku,OLD."productId") AND "bottleParentId" IS NOT NULL) THEN
        RAISE EXCEPTION 'Change a bottle SKU using separate order lines';
      END IF;
    END IF;
    IF TG_OP='INSERT' THEN delta:=NEW.quantity; ELSE delta:=NEW.quantity-OLD.quantity; END IF;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public."Product" WHERE id=sku AND "bottleParentId" IS NOT NULL) THEN RETURN NULL; END IF;
  IF TG_OP <> 'DELETE' AND (NEW.quantity <= 0 OR NEW."variationId" IS NOT NULL) THEN RAISE EXCEPTION 'Invalid bottle quantity or variant'; END IF;
  IF delta <> 0 THEN
    UPDATE public."Product" SET "stockPieces"="stockPieces"-delta, "updatedAt"=clock_timestamp()
      WHERE id=sku AND (delta < 0 OR (available AND "stockPieces" >= delta));
    IF NOT FOUND THEN RAISE EXCEPTION 'Not enough full bottles in stock'; END IF;
  END IF;
  RETURN NULL;
END $function$;

CREATE OR REPLACE TRIGGER bottle_order_quantity
AFTER INSERT OR DELETE OR UPDATE OF quantity, "productId", "variationId", "externalInvoiceOnly", "orderId"
ON public."OrderItem"
FOR EACH ROW EXECUTE FUNCTION public.bottle_order_quantity();
