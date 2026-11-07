-- Stage 11: sandbox-only audit of timed-out inventory reservations.
-- APPLY ONLY to disposable dropzone_ci/dropzone_sandbox, after 008.
-- This is NOT a live checkout migration. It creates no scheduler or payment path.
BEGIN;

CREATE TABLE IF NOT EXISTS commerce_sandbox_order_expirations (
  order_id uuid PRIMARY KEY REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  released_units integer NOT NULL CHECK (released_units > 0),
  released_lines integer NOT NULL CHECK (released_lines > 0),
  expired_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
