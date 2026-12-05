-- Simulation-only intent records, separate from actual commerce_payments.
-- Requires 011, 014, 015. Keep all migration 011 payment guards intact.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_operational_payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES commerce_operational_order_requests(order_id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  amount_toman bigint NOT NULL CHECK (amount_toman BETWEEN 1 AND 900000000020000000),
  provider text NOT NULL DEFAULT 'sandbox_simulated' CHECK (provider='sandbox_simulated'),
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  CHECK (expires_at>created_at AND expires_at<=created_at+interval '15 minutes')
);
CREATE OR REPLACE FUNCTION reject_operational_payment_intent_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Simulation payment intent is immutable';
END;
$$;
DROP TRIGGER IF EXISTS operational_payment_intent_immutable ON commerce_operational_payment_intents;
CREATE TRIGGER operational_payment_intent_immutable
BEFORE UPDATE OR DELETE ON commerce_operational_payment_intents
FOR EACH ROW EXECUTE FUNCTION reject_operational_payment_intent_mutation();
COMMIT;
