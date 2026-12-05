# DropZone — نقشه تکمیل و انتشار DZ-03

Baseline: main@2648091e6087935ff9404f83d2bf5e6137950a17. Audit date: 2026-12-05.
Program: [#31](https://github.com/imfarzdfrh/DropZone/issues/31). This is a source/CI-history inventory, not production certification.

## وضعیت تاییدشده در مخزن
- Nuxt/Vue/Tailwind, demo/live PostgreSQL catalog, admin catalog and bulk pricing, cart, customer auth/profile and read-only order history exist.
- Seller approvals, manual shipping quotes and indicative proforma exist; operational reservation foundation (migration 011) is sandbox-accessible, not a public order API. Real payment and fulfillment are disabled.
- Main baseline: latest Live storefront validation and Frontend readiness UAT both successful. New candidate CI and manual review remain separate.
- DZ-01 cleanup and optimized WebP references exist on main; original fallback artwork must not be deleted indiscriminately.
- DZ-02 PR #68 is open, clean at inspection, and latest three workflows passed; its checklist still requires remaining routes and owner visual review.
- ui/design-refinements initially equals main. Keep it separate from release/commerce work.

## اولویت‌ها و معیار پذیرش
| Priority / package | Remaining work | Acceptance |
| --- | --- | --- |
| P0 / DZ-03 | Reconcile open PRs, establish baseline, repair CI trigger coverage for scripts | Diff reviewed against current main; no duplicate implementation; all relevant CI on candidate |
| P0 / DZ-04 | Auth and catalog readiness; verify migrations 001–007, 009, 011, 012 as applicable, actual SKU stock, seller approval, image rights, real email and customer journey | Verified email/reset, cart ownership, no cross-account access; actual catalog reviewed; backup before migrations |
| P0 / DZ-05 | Shipping package profiles (#66), verified dimensions, quote expiry, address and carrier/tax contract | Physical quotes tied to cart/address/revision; no unsupported price promise; digital delivery rules separate |
| P0 / DZ-06 | Real order lifecycle, atomic reservation, cancellation and deployed expiry worker | Idempotency, concurrent checkout, rollback, no oversell, job failure monitoring |
| P0 / DZ-07 | Payment sandbox and reconciliation; provider chosen by owner | Server-side amount verification, signed callbacks, replay safety, exactly-once settlement and refund; no real charging |
| P0 / DZ-08 | Admin order operations, audit, secure digital delivery, physical tracking, returns | Role/ownership checks and complete order lifecycle in staging |
| P0 / DZ-09 | Security/privacy, operational support and deployment | HTTPS, secure cookies, rate limiting, secret management, persistent media, versioned migrations, backup/restore, monitoring, rollback and verified support |
| P1 / DZ-02 + UI | Finish responsive spacing: product, cart, checkout, account, auth, support, setup builder, admin, header/mobile nav; preserve neon FA/EN identity | Visual approval, keyboard/focus/reduced motion, RTL/LTR, 320–1440px overflow checks |
| P1 / DZ-10 | Performance and SEO release gate, accessibility, error/empty/loading states | Measured baseline/candidate results; SEO remains noindex until approved |
| P1 / DZ-11 | Wishlist persistence, real notifications, policy pages, invoice if needed | End-to-end data correctness; no demo wallet balances represented as real |
| P0 / DZ-12 | Final release candidate, controlled launch | All mandatory gates passed, owner sign-off, staged live purchase/refund only after explicit authorization |
| P2 | Reviews/moderation, coupons, wallet ledger, advanced merchandising | Separate scope; no fake balance or unverified promotions |

## Open PR disposition — review, do not blindly merge or close
- #68: continue visual work separately; no automatic merge.
- #66: inspect current main and port verified packaging stage with migration 013 and tests if still applicable.
- #62 / #59: compare reservation/expiry changes against current operational-order and sandbox modules; retain only nonduplicate safe improvements.
- #30 / #12 / #11: historical commerce foundations; compare against current main and issue #31; #11 targets old commerce branch.
- #25 / #13: independent visual/theme alternatives; preserve current identity unless approved.
- No PR has been closed or merged by this audit.

## Release safeguards
- Never apply sandbox migrations 008/010 to production/dev user data; integration tests use only disposable dropzone_ci as documented.
- Never enable sandbox checkout on a public origin or production database. Do not remove payment-blocking triggers to make UI look complete.
- Each package gets a separate branch, tests, diff review and owner approval before merging to main. Candidate CI is not evidence of deployment.
- Owner choices before launch: market/currency (current code uses toman), payment provider, shipping/fulfillment, business details and support address, hosting/domain. Do not invent these.
- Production DB counts, actual email delivery, credentials, legal policies, live site/device visuals, carrier rates, and restore procedure were not inspected here.
- Completion is gate-based, not a guessed percentage; update this checklist as evidence is collected.

## First implementation
The live-storefront workflow consumes scripts via unit tests (phase1-checks, etc.) but its pull_request path filter excludes scripts/. Include scripts/** so script-only changes cannot silently bypass this validation. Keep existing CI database protections unchanged.
