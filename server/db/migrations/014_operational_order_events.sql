-- Operational reservation audit, independent of sandbox migrations.
-- Apply after 011 and 013, with a verified backup. No payment activation.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_operational_order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES commerce_operational_order_requests(order_id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('reserved','customer_cancelled','hold_expired')),
  held_units integer NOT NULL CHECK (held_units BETWEEN 1 AND 600),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (order_id,event_type)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_operational_order_one_release_event
  ON commerce_operational_order_events(order_id)
  WHERE event_type IN ('customer_cancelled','hold_expired');
CREATE INDEX IF NOT EXISTS idx_operational_order_events_recent
  ON commerce_operational_order_events(created_at DESC,id DESC);
CREATE OR REPLACE FUNCTION reject_operational_order_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Operational order audit events are immutable';
END;
$$;
DROP TRIGGER IF EXISTS operational_order_event_immutable ON commerce_operational_order_events;
CREATE TRIGGER operational_order_event_immutable
BEFORE UPDATE OR DELETE ON commerce_operational_order_events
FOR EACH ROW EXECUTE FUNCTION reject_operational_order_event_mutation();
COMMIT;
