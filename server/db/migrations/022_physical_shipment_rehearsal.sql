-- Non-carrier synthetic parcels and immutable test tracking events only.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_shipment_rehearsals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES commerce_operational_order_shipping(order_id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK(request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  parcel_count integer NOT NULL CHECK(parcel_count BETWEEN 1 AND 30),
  total_weight_grams integer NOT NULL CHECK(total_weight_grams BETWEEN 1 AND 3000000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS commerce_shipment_rehearsal_parcels (
  shipment_id uuid NOT NULL REFERENCES commerce_shipment_rehearsals(id) ON DELETE RESTRICT,
  parcel_number integer NOT NULL CHECK(parcel_number BETWEEN 1 AND 30),
  weight_grams integer NOT NULL CHECK(weight_grams BETWEEN 1 AND 100000),
  length_mm integer NOT NULL CHECK(length_mm BETWEEN 10 AND 3000),
  width_mm integer NOT NULL CHECK(width_mm BETWEEN 10 AND 3000),
  height_mm integer NOT NULL CHECK(height_mm BETWEEN 10 AND 3000),
  PRIMARY KEY(shipment_id,parcel_number)
);
CREATE TABLE IF NOT EXISTS commerce_shipment_rehearsal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES commerce_shipment_rehearsals(id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK(request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  step text NOT NULL CHECK(step IN ('packed_test','dispatch_test','delivery_test')),
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(shipment_id,request_key), UNIQUE(shipment_id,step)
);
CREATE OR REPLACE FUNCTION reject_shipment_rehearsal_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Shipment rehearsal record is immutable';
END;
$$;
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['commerce_shipment_rehearsals','commerce_shipment_rehearsal_parcels','commerce_shipment_rehearsal_events'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS shipment_rehearsal_immutable ON %I',table_name);
    EXECUTE format('CREATE TRIGGER shipment_rehearsal_immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_shipment_rehearsal_mutation()',table_name);
  END LOOP;
END;
$$;
COMMIT;
