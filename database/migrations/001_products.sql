CREATE TABLE IF NOT EXISTS store_products (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 slug VARCHAR(120) NOT NULL UNIQUE,
 sku VARCHAR(80) UNIQUE,
 name_en VARCHAR(200) NOT NULL,
 name_fa VARCHAR(200) NOT NULL DEFAULT '',
 summary_en TEXT NOT NULL DEFAULT '',
 summary_fa TEXT NOT NULL DEFAULT '',
 description_en TEXT NOT NULL DEFAULT '',
 description_fa TEXT NOT NULL DEFAULT '',
 category VARCHAR(70) NOT NULL,
 subcategory VARCHAR(70) NOT NULL DEFAULT '',
 kind VARCHAR(10) NOT NULL CHECK (kind IN ('physical','digital')),
 image_url TEXT NOT NULL DEFAULT '',
 currency VARCHAR(3) NOT NULL CHECK (currency IN ('IRR','USD','EUR')),
 price_minor BIGINT NOT NULL CHECK (price_minor BETWEEN 0 AND 9000000000000),
 stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
 status VARCHAR(12) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS store_products_public_idx ON store_products(status, category, id DESC);
