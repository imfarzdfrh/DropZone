-- Opt-in customer identity. After 001 and 004; no real payment.
BEGIN;
CREATE TABLE IF NOT EXISTS commerce_customer_credentials (
 customer_id uuid PRIMARY KEY REFERENCES commerce_customers(id) ON DELETE CASCADE,
 password_hash text NOT NULL,
 email_verified_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS commerce_customer_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 customer_id uuid NOT NULL REFERENCES commerce_customers(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customer_sessions_customer
 ON commerce_customer_sessions(customer_id, expires_at);
CREATE TABLE IF NOT EXISTS commerce_customer_auth_attempts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 kind text NOT NULL CHECK (kind IN ('login','signup')),
 email text NOT NULL,
 ip_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_customer_attempts_ip
 ON commerce_customer_auth_attempts(kind, ip_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_attempts_email
 ON commerce_customer_auth_attempts(kind, email, created_at DESC);
ALTER TABLE commerce_cart_sessions
 ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES commerce_customers(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_one_cart
 ON commerce_cart_sessions(customer_id) WHERE customer_id IS NOT NULL;
COMMIT;
