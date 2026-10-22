# DropZone bilingual UI (English / فارسی)

- Default locale: **en** (preserves existing public routes and browser tests).
- Switch from the header on shop/account/support pages and the login/signup page.
- Persisted in a SameSite=Lax cookie (`dropzone-locale`) for server-rendered HTML, refreshes and client-side navigation.
- Shared `useState` synchronizes the locale instantly across components. `useHead` sets `html lang` and `dir` reactively.
- Translation map: `app/i18n/fa.ts`. Source English strings stay in existing Vue code as readable keys.
- Stable catalog IDs, filter values, price currency and legacy URLs are untouched.
- `app/utils/catalog.ts` optionally searches both original and localized terms.
- Persian uses RTL + native Persian date formatting; numeric prices, emails and password fields remain directionally isolated.
- Locale stylesheet overrides the original fixed LTR grids while retaining the right sidebar and gaming effects.

## Check before merging

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:storefront
npm run test:e2e
node tests/motion-browser.mjs
node tests/locale-browser.mjs
```

The locale switch is **cookie-based on existing routes**, not separate `/fa` and `/en` URLs. This preserves deep links, authentication demo routes and current integrations. If locale-specific URLs and `hreflang` SEO are required later, they should be added as a separate routing migration.

The store's data, payment, authentication and order fulfillment are still demo-only, as before localization.
