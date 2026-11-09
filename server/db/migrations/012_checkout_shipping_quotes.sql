-- Stage 7: optional manual shipping quote workflow, no payment or live order creation.
-- Apply only after a tested backup and migrations 001, 004, 005, 009, 011.
-- No sandbox-only tables are referenced.
BEGIN;

CREATE TABLE IF NOT EXISTS commerce_checkout_shipping_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES commerce_customers(id) ON DELETE RESTRICT,
  cart_id uuid REFERENCES commerce_cart_sessions(id) ON DELETE SET NULL,
  request_key text NOT NULL CHECK (request_key ~ '^[A-Za-z0-9_-]{16,72}$'),
  cart_fingerprint char(64) NOT NULL CHECK (cart_fingerprint ~ '^[a-f0-9]{64}$'),
  subtotal_toman bigint NOT NULL CHECK (subtotal_toman > 0),
  province text NOT NULL CHECK (char_length(province) BETWEEN 2 AND 80),
  city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, request_key)
);
CREATE INDEX IF NOT EXISTS idx_checkout_shipping_customer
  ON commerce_checkout_shipping_requests(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS commerce_checkout_shipping_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES commerce_checkout_shipping_requests(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version BETWEEN 1 AND 100),
  carrier_name text NOT NULL CHECK (char_length(carrier_name) BETWEEN 2 AND 100),
  service_name text NOT NULL CHECK (char_length(service_name) BETWEEN 2 AND 100),
  source_reference text NOT NULL CHECK (char_length(source_reference) BETWEEN 3 AND 200),
  source_confirmed boolean NOT NULL DEFAULT false CHECK (source_confirmed),
  fee_toman bigint NOT NULL CHECK (fee_toman BETWEEN 0 AND 20000000),
  quoted_by_admin uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'offered'
    CHECK (status IN ('offered','accepted','superseded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  UNIQUE(request_id, version),
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '60 minutes'),
  CHECK (
    (status = 'accepted' AND accepted_at IS NOT NULL) OR
    (status <> 'accepted' AND accepted_at IS NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_checkout_shipping_one_current_quote
  ON commerce_checkout_shipping_quotes(request_id)
  WHERE status IN ('offered','accepted');
CREATE INDEX IF NOT EXISTS idx_checkout_shipping_quote_history
  ON commerce_checkout_shipping_quotes(request_id,version DESC);

COMMIT;
