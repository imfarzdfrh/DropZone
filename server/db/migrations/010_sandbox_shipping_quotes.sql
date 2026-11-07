-- Sandbox-only shipping quotes and expiring stock holds.
-- This migration is intentionally REFUSED outside disposable test databases.
BEGIN;
DO $$
BEGIN
  IF current_database() NOT IN ('dropzone_ci', 'dropzone_sandbox') THEN
    RAISE EXCEPTION 'Sandbox shipping migration 010 is forbidden outside disposable test databases';
  END IF;
END $$;

ALTER TABLE commerce_sandbox_order_holds
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL
  DEFAULT (now() + interval '20 minutes');

CREATE INDEX IF NOT EXISTS idx_sandbox_order_holds_expiry
  ON commerce_sandbox_order_holds(expires_at, order_id) WHERE state = 'held';

CREATE TABLE IF NOT EXISTS commerce_sandbox_shipping_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version BETWEEN 1 AND 1000),
  carrier_name text NOT NULL CHECK (char_length(carrier_name) BETWEEN 2 AND 100),
  source_reference text NOT NULL CHECK (char_length(source_reference) BETWEEN 3 AND 180),
  fee_toman bigint NOT NULL CHECK (fee_toman BETWEEN 0 AND 10000000),
  status text NOT NULL DEFAULT 'offered'
    CHECK (status IN ('offered','accepted','superseded')),
  quoted_by_admin uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  UNIQUE (order_id, version),
  CONSTRAINT sandbox_quote_expiry_check CHECK (expires_at > created_at),
  CONSTRAINT sandbox_quote_acceptance_check CHECK (
    (status = 'accepted' AND accepted_at IS NOT NULL) OR
    (status <> 'accepted' AND accepted_at IS NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sandbox_shipping_quote_current
  ON commerce_sandbox_shipping_quotes(order_id)
  WHERE status IN ('offered','accepted');
CREATE INDEX IF NOT EXISTS idx_sandbox_shipping_quote_order
  ON commerce_sandbox_shipping_quotes(order_id, version DESC);
COMMIT;
