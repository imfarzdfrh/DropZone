-- Stage 9: additive, sandbox-only order idempotency & inventory hold tracking.
-- Apply ONLY to disposable dropzone_ci/dropzone_sandbox. Never migrate live DB for this feature.
-- Existing checkout remains read-only and no real gateway is connected.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_sandbox_order_requests (
  customer_id uuid NOT NULL REFERENCES commerce_customers(id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  expected_subtotal_toman bigint NOT NULL CHECK (expected_subtotal_toman >= 0),
  order_id uuid NOT NULL UNIQUE REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, request_key)
);
CREATE TABLE IF NOT EXISTS commerce_sandbox_order_holds (
  order_id uuid NOT NULL REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  state text NOT NULL DEFAULT 'held' CHECK (state IN ('held','captured','released')),
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  PRIMARY KEY (order_id, variant_id),
  CONSTRAINT commerce_sandbox_hold_settlement_check CHECK (
    (state = 'held' AND settled_at IS NULL) OR (state <> 'held' AND settled_at IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_commerce_sandbox_holds_held
  ON commerce_sandbox_order_holds(order_id) WHERE state = 'held';
COMMIT;
