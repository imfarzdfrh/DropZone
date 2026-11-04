# DropZone

Nuxt 4 / Vue 3 gaming storefront with a demo mode and an opt-in PostgreSQL Commerce
backend. The repository includes a customer authentication API, server-backed cart,
admin product/media editor, customer order history (read-only), and isolated
sandbox-only checkout tests. **Real checkout, bank payments and delivery are not live.**

## Development

Requires Node.js 22.18+ or Node.js 24.

~~~bash
npm ci
npm run dev
~~~

Demo storefront mode runs without a database. Demo accounts, wallet and sample cart
are not a real identity or purchase system. In PostgreSQL Commerce mode, customers
sign in with server-verified credentials and revocable HttpOnly sessions. The
PostgreSQL schema must be migrated and validated before turning on the real mode.

## Verification

~~~bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
~~~

Disposable PostgreSQL integration suites **require** DROPZONE_TEST_DATABASE_URL
with an exact database name of dropzone_ci and must never run against developer
or production data. The repository's GitHub Actions workflow provisions an isolated
CI database for these tests.

## Phase 1 — preparing the actual store (read-only preflight)

Read [Phase 1 migration/catalog/customer UAT guide](docs/PHASE1_COMMERCE_READINESS_20261104.fa.md).
With an explicitly reviewed local development DATABASE_URL:

~~~bash
node --env-file=.env scripts/phase1-preflight.mjs
# or when DATABASE_URL is already exported:
npm run preflight:phase1
~~~

The preflight reads schema and catalog counts only; it never changes data.
It distinguishes priced/stocked products from products with zero price or missing
cover images. These are manual-review **candidates**, not approved sale items.

See [Customer auth rollout](docs/CUSTOMER_AUTH_ROLLOUT.fa.md),
[Curated catalogue](docs/CURATED_GAMING_CATALOG.fa.md),
and [Go-live program](https://github.com/imfarzdfrh/DropZone/issues/31).

## Important restrictions

- Never enable sandbox-only order flags on a production database or public origin.
- Never apply migration 008_sandbox_order_holds.sql to dropzone_dev/production.
- No payment flow is authorized merely because customer login or catalog works.
- Store private secrets only in server-side environment or secret management.
- The real storefront requires HTTPS, verified email, backups and operational UAT
  before accepting customers and money.
