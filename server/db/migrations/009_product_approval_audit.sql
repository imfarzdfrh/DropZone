-- Catalog approval is separate from public checkout, which stays disabled.
-- Forward-only, run after 001, 002 and 003, following a verified database backup.
BEGIN;

CREATE TABLE IF NOT EXISTS commerce_product_approval_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES commerce_products(id) ON DELETE RESTRICT,
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('approved', 'revoked')),
  fingerprint char(64) NOT NULL CHECK (fingerprint ~ '^[a-f0-9]{64}$'),
  supplier_name text,
  supplier_reference text,
  review_note text NOT NULL,
  image_rights_confirmed boolean NOT NULL DEFAULT false,
  price_stock_confirmed boolean NOT NULL DEFAULT false,
  specifications_confirmed boolean NOT NULL DEFAULT false,
  fulfillment_confirmed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(review_note) BETWEEN 10 AND 1500),
  CHECK (supplier_name IS NULL OR length(supplier_name) BETWEEN 2 AND 200),
  CHECK (supplier_reference IS NULL OR length(supplier_reference) BETWEEN 2 AND 300),
  CHECK (action <> 'approved' OR (
    supplier_name IS NOT NULL AND supplier_reference IS NOT NULL
    AND image_rights_confirmed AND price_stock_confirmed
    AND specifications_confirmed AND fulfillment_confirmed
  ))
);
CREATE INDEX IF NOT EXISTS idx_product_approval_latest
  ON commerce_product_approval_events(product_id, id DESC);

-- Audit events must not be silently edited or deleted by the application role.
CREATE OR REPLACE FUNCTION reject_product_approval_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Product approval audit events are immutable';
END;
$$;
DROP TRIGGER IF EXISTS product_approval_events_immutable ON commerce_product_approval_events;
CREATE TRIGGER product_approval_events_immutable
BEFORE UPDATE OR DELETE ON commerce_product_approval_events
FOR EACH ROW EXECUTE FUNCTION reject_product_approval_event_mutation();

COMMIT;
