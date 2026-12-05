-- Independent rehearsal ledger. Never authorizes real delivery.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_fulfillment_rehearsal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES commerce_operational_order_requests(order_id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK(kind IN ('digital','physical')),
  step text NOT NULL CHECK(step IN ('reviewed','prepared','handoff_rehearsed')),
  request_key text NOT NULL CHECK(request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(order_id,request_key),
  UNIQUE(order_id,kind,step)
);
CREATE OR REPLACE FUNCTION reject_fulfillment_rehearsal_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Fulfillment rehearsal event is immutable';
END;
$$;
DROP TRIGGER IF EXISTS fulfillment_rehearsal_immutable ON commerce_fulfillment_rehearsal_events;
CREATE TRIGGER fulfillment_rehearsal_immutable BEFORE UPDATE OR DELETE
ON commerce_fulfillment_rehearsal_events FOR EACH ROW EXECUTE FUNCTION reject_fulfillment_rehearsal_mutation();
COMMIT;
