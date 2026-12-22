-- Delivery-only corrections with an atomic audit and shipment booking guard.
-- The invoiced amount, tax, invoice document, and customer profile are not edited.
CREATE TABLE europerfume_internal.dhl_label_attempt (
 order_id integer PRIMARY KEY REFERENCES public."Order"(id) ON DELETE RESTRICT,
 token uuid NOT NULL UNIQUE,
 state text NOT NULL DEFAULT 'CREATING' CHECK (state IN ('CREATING','UNCONFIRMED')),
 started_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE europerfume_internal.delivery_address_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 order_id integer NOT NULL REFERENCES public."Order"(id) ON DELETE CASCADE,
 actor_user_id integer NOT NULL,
 reason text NOT NULL CHECK (char_length(reason) BETWEEN 5 AND 200),
 old_address jsonb NOT NULL,
 new_address jsonb NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX delivery_address_audit_order ON europerfume_internal.delivery_address_audit(order_id,id);
ALTER TABLE europerfume_internal.dhl_label_attempt ENABLE ROW LEVEL SECURITY;
ALTER TABLE europerfume_internal.delivery_address_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON europerfume_internal.dhl_label_attempt, europerfume_internal.delivery_address_audit FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE europerfume_internal.delivery_address_audit_id_seq FROM PUBLIC, anon, authenticated, service_role;
