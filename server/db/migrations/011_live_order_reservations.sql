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

-- A payment attempt and an inventory release must coordinate through the order lock.
-- The release worker intentionally refuses orders with pending/verified payments.
COMMIT;
