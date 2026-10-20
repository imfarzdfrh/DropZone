# DROPZONE — Commerce Foundation (development milestone)

This is a first persistence/admin increment, NOT a payment-ready store. Existing cart, sign-in, wallet, checkout and reviews are demos. Keep checkout inactive. All pages remain noindex until genuine listings, policies and order fulfillment are operational.

## Changes

- PostgreSQL 16 in a separate local Docker Compose file.
- Versioned SQL migrations for products, statuses, prices in integer minor units, images, localized descriptions, stock and category.
- Admin login based on a **single, environment-configured** administrator using scrypt password hashes, signed HTTP-only cookies, strict SameSite, origin checks and a basic process-local login limiter.
- Authenticated admin product CRUD (create, edit and publish/draft; not deletion), with server-side validation and parameterized SQL.
- Public read-only API for published products. Drafts never appear in public API.
- Responsive administrator page at /admin and /admin/products.
- Switchable storefront: demo catalog by default; use env flag to show **only real published PostgreSQL catalog entries**. Real listings have unique slugs and bilingual product detail pages.
- Real DB products are viewable, but ordering and wishlist actions are deliberately disabled until the order backend exists.
- No sample products copied into PostgreSQL, no fake ratings, and no false availability/offer markup.

## Local setup (Ubuntu)

Use Node 22.18+ or Node 24. Fetch the feature branch, then:

1. Copy .env.example to .env and change POSTGRES_PASSWORD to a long random value.
2. Set DATABASE_URL with that SAME password. Percent-encode special characters in the URL.
3. Generate an admin password hash without putting the password in shell history:

    read -rsp 'Admin password: ' DZ_PASSWORD; echo
    printf %s "$DZ_PASSWORD" | node scripts/hash-admin-password.mjs
    unset DZ_PASSWORD

   Copy the generated hash into ADMIN_PASSWORD_HASH; set ADMIN_EMAIL to your actual email. Generate ADMIN_SESSION_SECRET using openssl rand -hex 32.
4. Install dependencies: npm ci
5. Start local PostgreSQL: docker compose --env-file .env -f compose.db.yaml up -d
6. Apply DB migrations: npm run db:migrate
7. Start Nuxt: npm run dev
8. Open http://localhost:3000/admin and sign in. Create a draft, then provide genuine product name, Persian text, image URL and positive price before publishing.
9. When ready to preview the actual catalog, set NUXT_PUBLIC_CATALOG_MODE=live in .env and **restart Nuxt**. Draft products must never appear in /shop or /api/products.

Currency: IRR amounts are stored as **rials**, not tomans, with no decimal minor fraction. USD/EUR are stored in cents. Example: 1,250,000 IRR = priceMinor 1250000. USD 49.99 = priceMinor 4999. Pricing remains informational and cannot yet be charged.

Catalog mode demo is the default. Do not enable real-product cart actions without a trusted order and inventory reservation service.

## Manual verification

- npm ci
- npm run lint
- npm run typecheck
- npm test
- npm run build
- npm run test:product
- npm run test:commerce
- Visit /admin as an unsigned visitor; /api/admin/products must return 401.
- Login with the administrator's credentials and create one *draft*. Confirm that GET /api/products does not include it.
- Publish it with a real name, summary, positive integer priceMinor and HTTPS product image. Confirm it appears in /api/products and in /shop in live mode.
- Open both /product/<slug> and /fa/product/<slug>; inspect server HTML and noindex. Confirm no checkout action is offered.
- Logout and confirm product POST/PUT endpoints return 401.
- Validate mobile layout, broken images, accessibility, and whether server-side SSR can reach PostgreSQL.

## Remaining blockers before real orders

Full customer accounts and roles, storage/upload pipeline, product variants, permanent public slugs with redirects, transactional inventory and checkout, payment webhooks and idempotency, order/fulfillment/refunds, real verified reviews, production-grade rate limiting/audit trail, automated DB backup and recovery testing, privacy/return policies, transactional emails, inventory pricing validation, production monitoring, verified SEO sitemap and category landing pages.

The basic login limiter uses process memory only: place production admin behind an external rate limiter and add persisted admin identities/MFA before broad team access. Make sure HTTPS, secure cookies, a production origin-aware reverse proxy, and database TLS are configured appropriately.

The Postgres data volume persists across container restarts. Backup before schema changes. Never run docker compose down -v on production data.
