-- Operational order foundation. Forward-only and safe on a normal commerce DB.
-- NO public checkout or payment is enabled by creating these tables.
-- Requires 001 + 004 + 005 + 009. Never apply sandbox-only 008/010 on live DB.
BEGIN;

CREATE TABLE IF NOT EXISTS commerce_operational_order_requests (
  customer_id uuid NOT NULL REFERENCES commerce_customers(id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  expected_subtotal_toman bigint NOT NULL CHECK (expected_subtotal_toman > 0),
  order_id uuid NOT NULL UNIQUE REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, request_key)
);

CREATE TABLE IF NOT EXISTS commerce_operational_order_holds (
  order_id uuid NOT NULL REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES commerce_product_variants(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  state text NOT NULL DEFAULT 'held' CHECK (state IN ('held','released')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  PRIMARY KEY (order_id, variant_id),
  CONSTRAINT operational_hold_settlement_check CHECK (
    (state = 'held' AND settled_at IS NULL) OR
    (state = 'released' AND settled_at IS NOT NULL)
  ),
  CONSTRAINT operational_hold_expiration_range CHECK (
    expires_at > created_at AND expires_at <= created_at + interval '30 minutes'
  )
);

CREATE INDEX IF NOT EXISTS idx_operational_held_expiration
  ON commerce_operational_order_holds (expires_at, order_id)
  WHERE state = 'held';

-- Database-level payment boundary. Until a separate reviewed migration
-- explicitly implements verified payment captures, these orders can never
-- be transitioned to paid/fulfilling/shipped/delivered/refunded.
CREATE OR REPLACE FUNCTION guard_operational_order_payment_state()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM commerce_operational_order_requests
    WHERE order_id = NEW.id
  ) AND NEW.status NOT IN ('pending_payment','cancelled') THEN
    RAISE EXCEPTION 'Operational foundation order cannot be marked paid';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS operational_order_payment_guard ON commerce_orders;
CREATE TRIGGER operational_order_payment_guard
BEFORE UPDATE OF status ON commerce_orders
FOR EACH ROW EXECUTE FUNCTION guard_operational_order_payment_state();

COMMIT;
