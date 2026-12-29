-- Widen only the existing private per-shipment email stage constraint.
-- No historical shipments are selected, modified or sent mail.
ALTER TABLE europerfume_internal.dhl_delivery_email
  DROP CONSTRAINT dhl_delivery_email_stage_check,
  ADD CONSTRAINT dhl_delivery_email_stage_check
    CHECK (stage IN ('prepared','in_transit','delivered'));
