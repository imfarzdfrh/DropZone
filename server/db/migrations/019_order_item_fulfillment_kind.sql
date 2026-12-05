-- Preserve product kind at order creation. Existing items remain unknown:
-- current catalog kind is not reliable historical evidence.
BEGIN;
ALTER TABLE commerce_order_items
  ADD COLUMN IF NOT EXISTS fulfillment_kind text
  CHECK (fulfillment_kind IN ('digital','physical'));
COMMIT;
