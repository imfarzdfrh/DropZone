-- Run AFTER 001_commerce_foundation.sql, once, on PostgreSQL 15+.
BEGIN;

CREATE TABLE IF NOT EXISTS commerce_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email) AND length(email) <= 254),
  name text NOT NULL,
  password_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS commerce_admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES commerce_admins(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_commerce_admin_sessions_admin
  ON commerce_admin_sessions(admin_id, expires_at);

CREATE TABLE IF NOT EXISTS commerce_admin_login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_commerce_admin_attempts_email
  ON commerce_admin_login_attempts(email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commerce_admin_attempts_ip
  ON commerce_admin_login_attempts(ip_hash, created_at DESC);

COMMIT;
