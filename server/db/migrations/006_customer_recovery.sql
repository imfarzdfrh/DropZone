-- One-time, hashed customer verification/recovery tokens. Requires migration 005.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_customer_action_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES commerce_customers(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customer_action_customer
  ON commerce_customer_action_tokens(customer_id,purpose,created_at DESC);
CREATE TABLE IF NOT EXISTS commerce_customer_action_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  purpose text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  email text NOT NULL,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customer_action_attempt_ip
  ON commerce_customer_action_attempts(purpose,ip_hash,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_action_attempt_email
  ON commerce_customer_action_attempts(purpose,email,created_at DESC);
COMMIT;
