-- Simulation-only refund ledger; never a bank refund or commerce payment.
-- Requires 017. Preserve the operational no-payment guards from 011.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_operational_payment_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  simulation_id uuid NOT NULL REFERENCES commerce_operational_payment_simulations(id) ON DELETE RESTRICT,
  request_key text NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  amount_toman bigint NOT NULL CHECK (amount_toman BETWEEN 1 AND 900000000020000000),
  requested_by_admin uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (simulation_id,request_key)
);
CREATE OR REPLACE FUNCTION reject_operational_refund_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Simulation refund record is immutable';
END;
$$;
DROP TRIGGER IF EXISTS operational_refund_immutable ON commerce_operational_payment_refunds;
CREATE TRIGGER operational_refund_immutable BEFORE UPDATE OR DELETE
ON commerce_operational_payment_refunds FOR EACH ROW
EXECUTE FUNCTION reject_operational_refund_mutation();
COMMIT;
