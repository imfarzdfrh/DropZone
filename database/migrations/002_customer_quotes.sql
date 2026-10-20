-- Customer identities and immutable, UNPAID purchase estimates.
-- Quotes do not reserve inventory, charge money, or create a fulfillment obligation.
CREATE TABLE IF NOT EXISTS store_customers (
  id UUID PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  password_hash TEXT NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT valid_customer_email CHECK (email = lower(email))
);
CREATE TABLE IF NOT EXISTS store_customer_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES store_customers(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_sessions_owner_idx ON store_customer_sessions(customer_id, expires_at);
CREATE TABLE IF NOT EXISTS store_order_quotes (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES store_customers(id) ON DELETE CASCADE,
  idempotency_key UUID NOT NULL,
  currency VARCHAR(3) NOT NULL CHECK(currency IN ('IRR','EUR','USD')),
  subtotal_minor BIGINT NOT NULL CHECK(subtotal_minor > 0 AND subtotal_minor <= 9000000000000),
  status VARCHAR(12) NOT NULL DEFAULT 'quote' CHECK (status = 'quote'),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(customer_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS order_quotes_customer_idx ON store_order_quotes(customer_id, created_at DESC);
CREATE TABLE IF NOT EXISTS store_order_quote_lines (
  quote_id UUID NOT NULL REFERENCES store_order_quotes(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES store_products(id),
  name_en VARCHAR(200) NOT NULL,
  name_fa VARCHAR(200) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  unit_minor BIGINT NOT NULL CHECK (unit_minor > 0),
  PRIMARY KEY(quote_id, product_id)
);
