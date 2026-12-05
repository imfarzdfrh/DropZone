-- Simulation results are NOT real payment records or settlement authorizations.
-- Requires 016. Migration 011 payment guards remain unchanged.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_operational_payment_simulations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id uuid NOT NULL UNIQUE REFERENCES commerce_operational_payment_intents(id) ON DELETE RESTRICT,
  event_key text NOT NULL CHECK (event_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  outcome text NOT NULL CHECK (outcome IN ('simulated_success','simulated_failure')),
  amount_toman bigint NOT NULL CHECK (amount_toman BETWEEN 1 AND 900000000020000000),
  simulated_reference uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE OR REPLACE FUNCTION reject_operational_payment_simulation_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Simulation payment result is immutable';
END;
$$;
DROP TRIGGER IF EXISTS operational_payment_simulation_immutable ON commerce_operational_payment_simulations;
CREATE TRIGGER operational_payment_simulation_immutable
BEFORE UPDATE OR DELETE ON commerce_operational_payment_simulations
FOR EACH ROW EXECUTE FUNCTION reject_operational_payment_simulation_mutation();
COMMIT;
