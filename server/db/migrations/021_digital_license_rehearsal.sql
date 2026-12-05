-- Synthetic inventory only; no redeemable code or secret is stored.
-- Requires 019 and 020. No fulfillment or inventory change in the real catalog.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_digital_rehearsal_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
  request_key text NOT NULL UNIQUE CHECK(request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 100),
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS commerce_digital_rehearsal_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES commerce_digital_rehearsal_batches(id) ON DELETE RESTRICT,
  unit_number integer NOT NULL CHECK(unit_number BETWEEN 1 AND 100),
  UNIQUE(batch_id,unit_number)
);
CREATE TABLE IF NOT EXISTS commerce_digital_rehearsal_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES commerce_operational_order_requests(order_id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK(request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(order_id), UNIQUE(order_id,request_key)
);
CREATE TABLE IF NOT EXISTS commerce_digital_rehearsal_assignments (
  allocation_id uuid NOT NULL REFERENCES commerce_digital_rehearsal_allocations(id) ON DELETE RESTRICT,
  unit_id uuid PRIMARY KEY REFERENCES commerce_digital_rehearsal_units(id) ON DELETE RESTRICT,
  order_item_id uuid NOT NULL REFERENCES commerce_order_items(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS digital_rehearsal_batch_variant ON commerce_digital_rehearsal_batches(variant_id,id);
CREATE INDEX IF NOT EXISTS digital_rehearsal_assignment_allocation ON commerce_digital_rehearsal_assignments(allocation_id);
CREATE OR REPLACE FUNCTION reject_digital_rehearsal_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Digital rehearsal record is immutable';
END;
$$;
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['commerce_digital_rehearsal_batches','commerce_digital_rehearsal_units','commerce_digital_rehearsal_allocations','commerce_digital_rehearsal_assignments'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS digital_rehearsal_immutable ON %I',table_name);
    EXECUTE format('CREATE TRIGGER digital_rehearsal_immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_digital_rehearsal_mutation()',table_name);
  END LOOP;
END;
$$;
COMMIT;
