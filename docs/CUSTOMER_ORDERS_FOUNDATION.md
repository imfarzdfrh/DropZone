# DROPZONE — Customer Identity and Quote Foundation

This milestone adds persistent customer identities and unpaid quote requests, NOT paid orders. The demo catalog remains the default. No payments or stock reservations take place.

## Implemented
- PostgreSQL migration 002: customers, session hashes, quote rows, immutable quote lines, idempotency.
- Passwords salted and hashed with scrypt. Sessions use opaque random tokens, a database-side SHA-256 digest, HttpOnly cookies and SameSite.
- Registration disabled by default through CUSTOMER_REGISTRATION_ENABLED=false. Enable only for local QA until email verification and robust anti-abuse controls are built.
- Login, logout, authenticated current customer, live-mode cart and quote history at /customer/quotes.
- Prices, quantities, availability, currency and totals are verified and calculated on the server.
- A quote is NOT a paid order, holds no stock, charges no money, and expires after seven days.
- The demo wallet/account routes are redirected to real-mode customer routes when NUXT_PUBLIC_CATALOG_MODE=live.

## Local development
1. Fetch the feature branch and run npm ci.
2. Prepare PostgreSQL using compose.db.yaml and your private .env file.
3. Run npm run db:migrate.
4. For local testing set NUXT_PUBLIC_CATALOG_MODE=live and CUSTOMER_REGISTRATION_ENABLED=true, then restart Nuxt.
5. Create a customer at /customer/register and add published database products to the live cart.
6. Save an unpaid quote in /cart and review it at /customer/quotes.
7. Run lint, typecheck, test, build, db:migrate, test:commerce:db and test:customer.

## Not yet production ready
Email ownership checks, password recovery, durable rate limits, data/privacy controls, addresses, shipping and tax calculation, payment provider + signature-verified webhooks, paid order states, inventory holds and reconciliation, refunds, invoices, audit logging and backups. Keep noindex and payment disabled.
