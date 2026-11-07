-- Stage 12: production-compatible order idempotency and expiring stock reservation
-- schema only. No public live-order writer or payment gateway is enabled.
-- Forward only, additive; apply after 001 foundation and a verified backup.
BEGIN;

CREATE TABLE IF NOT EXISTS commerce_live_order_requests (
  customer_id uuid NOT NULL REFERENCES commerce_customers(id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  request_fingerprint char(64) NOT NULL CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  order_id uuid NOT NULL UNIQUE REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, request_key)
);

CREATE TABLE IF NOT EXISTS commerce_live_order_holds (
  order_id uuid NOT NULL REFERENCES commerce_live_order_requests(order_id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  state text NOT NULL DEFAULT 'held' CHECK (state IN ('held','captured','released')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  settled_at timestamptz,
  PRIMARY KEY (order_id, variant_id),
  CONSTRAINT live_hold_settlement_check CHECK (
    (state = 'held' AND settled_at IS NULL) OR
    (state <> 'held' AND settled_at IS NOT NULL)
  ),
  CONSTRAINT live_hold_expiry_check CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_live_order_holds_expiry
  ON commerce_live_order_holds (expires_at, order_id) WHERE state = 'held';

CREATE TABLE IF NOT EXISTS commerce_live_order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES commerce_live_order_requests(order_id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('hold_expired', 'payment_reconciliation_hold')),
  actor_type text NOT NULL CHECK (actor_type IN ('admin', 'system')),
  actor_admin_id uuid REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(detail)='object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT live_order_event_actor_check CHECK (
    (actor_type='admin' AND actor_admin_id IS NOT NULL) OR
    (actor_type='system' AND actor_admin_id IS NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_live_order_events_order
  ON commerce_live_order_events(order_id, id DESC);

CREATE OR REPLACE FUNCTION reject_live_order_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $liveaudit$
BEGIN
  RAISE EXCEPTION 'Live order audit events are immutable';
END;
$liveaudit$;
DROP TRIGGER IF EXISTS live_order_events_immutable ON commerce_live_order_events;
CREATE TRIGGER live_order_events_immutable
BEFORE UPDATE OR DELETE ON commerce_live_order_events
FOR EACH ROW EXECUTE FUNCTION reject_live_order_event_mutation();

-- A payment attempt and an inventory release must coordinate through the order lock.
-- The release worker intentionally refuses orders with pending/verified payments.
COMMIT;
