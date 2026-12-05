-- Independent synthetic return requests; no real return, refund or stock change.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_return_rehearsals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES commerce_shipment_rehearsals(order_id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK(request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  reason text NOT NULL CHECK(reason IN ('damaged','wrong_item','defective','changed_mind','other')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE IF NOT EXISTS commerce_return_rehearsal_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id uuid NOT NULL UNIQUE REFERENCES commerce_return_rehearsals(id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK(request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  decision text NOT NULL CHECK(decision IN ('approved_test','rejected_test')),
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE OR REPLACE FUNCTION reject_return_rehearsal_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Return rehearsal record is immutable';
END;
$$;
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['commerce_return_rehearsals','commerce_return_rehearsal_decisions'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS return_rehearsal_immutable ON %I',table_name);
    EXECUTE format('CREATE TRIGGER return_rehearsal_immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_return_rehearsal_mutation()',table_name);
  END LOOP;
END;
$$;
COMMIT;
