-- Store the accepted advisory quote used for one unpaid operational draft.
-- Requires 011, 012, 013, 014. No booking, payment or public checkout.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_operational_order_shipping (
  order_id uuid PRIMARY KEY REFERENCES commerce_operational_order_requests(order_id) ON DELETE RESTRICT,
  request_id uuid NOT NULL UNIQUE REFERENCES commerce_checkout_shipping_requests(id) ON DELETE RESTRICT,
  quote_id uuid NOT NULL UNIQUE REFERENCES commerce_checkout_shipping_quotes(id) ON DELETE RESTRICT,
  cart_fingerprint char(64) NOT NULL CHECK (cart_fingerprint ~ '^[a-f0-9]{64}$'),
  province text NOT NULL,
  city text NOT NULL,
  carrier_name text NOT NULL,
  service_name text NOT NULL,
  source_reference text NOT NULL,
  fee_toman bigint NOT NULL CHECK (fee_toman BETWEEN 0 AND 20000000),
  quote_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE OR REPLACE FUNCTION reject_operational_shipping_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Operational shipping snapshot is immutable';
END;
$$;
DROP TRIGGER IF EXISTS operational_shipping_immutable ON commerce_operational_order_shipping;
CREATE TRIGGER operational_shipping_immutable
BEFORE UPDATE OR DELETE ON commerce_operational_order_shipping
FOR EACH ROW EXECUTE FUNCTION reject_operational_shipping_mutation();
COMMIT;
