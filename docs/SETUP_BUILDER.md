# DropZone — interactive setup builder (MVP)

URL: `/setup-builder`

This page is a game-like, **visual sample configurator** for a gaming desk and computer build.
It does not connect to a retailer's hardware SKU database, price feed or manufacturer validation service.

## Interaction
- Home/navbar → **Build Setup / ستاپ خودتو بساز**.
- Desktop is a CSS-illustrated responsive desk with keyboard, mouse, monitor, PC case, interactive hotspots and animated RGB ambience.
- Switch between desk accessories and internal PC component choices.
- Choose parts in the panel and see the selected state, budget total and compatibility results update.
- Your selections are saved in browser localStorage; **Share build** produces a query-string link with strictly validated IDs and no personal data.
- Reset restores the sample setup.
- Only selections with verified **matching IDs from the existing demo catalog** are addable to cart. Internal parts are intentionally excluded — they are not existing storefront products.

## Rules and recommendations
`app/utils/setupCompatibility.ts` checks:
- motherboard socket ↔ CPU socket
- motherboard memory standard ↔ RAM DDR generation
- motherboard form factor ↔ supported case board sizes
- GPU length ↔ case space
- cooler height ↔ case space
- cooler supported socket ↔ CPU socket
- estimated total wattage + demo margin ↔ PSU wattage
- QHD monitor + entry-level GPU is a *non-blocking advisory*.

Recommendations are sorted by whether a **candidate passes current checks**.
They do not rely on brand name and are not FPS benchmarks or verified product compatibility.
Current prices and technical specifications are **illustrative only**; users must check the
manufacturer model, BIOS version, RAM QVL, connectors, measured clearance, and current local price.


## Evidence-based compatibility (2026-11-05)

**Current milestone: verification-safe engine, not a complete live configurator.**
The static selection still contains intentionally illustrative items (cases, RAM kits,
GPUs without exact board-partner SKUs, coolers, power supplies and prices).
No AI-generated or demo fact is accepted as manufacturer verification.

The UI now distinguishes:

- **INCOMPATIBLE:** a concrete mismatch between two *exact-model* manufacturer-
  sourced fields (e.g. Intel LGA1700 vs ASUS AM5).
- **COMPATIBLE:** only when every required PC slot is selected AND all hard
  compatibility checks have traceable, exact-model evidence.
- **NOT VERIFIED:** missing parts, incomplete spec fields, an unknown BIOS
  support list or PSU connectors, or a rule involving any demo-only field.
  Even demo-suggested mismatches are warnings, not certified errors.

The verification fields live on `SetupPart` as `specSourceUrl`,
`specVerifiedOn`, and an **explicit list** of `verifiedFields`.
Only listed fields can be used as certified evidence. Sources attached to
specific CPUs and motherboards are the corresponding official AMD, Intel,
ASUS and MSI product pages, linked from the product viewer.

The current critical checks include CPU socket, DDR generation, motherboard
form factor, GPU and cooler clearance, cooler socket mounting, manufacturer-
specified PSU recommendation, exact SSD interface, supported CPU/BIOS list,
and PSU/GPU power connectors. If corresponding source-backed values are
missing, the rule stays pending rather than passing. TDP-based total wattage
is only an **illustrative warning**, never a hard incompatibility verdict;
80 PLUS efficiency and a GPU family name do not prove connector fit.

### Remaining release gates for a real commercial PC builder

1. Import exact manufacturer **model/SKU/revision**, technical fields and
   field-level source evidence for every candidate product, including
   motherboard CPU-support lists with BIOS minimum revisions, RAM layout/QVL,
   case dimensions, cooler mount kits, physical AIB GPU measurements and PSU
   native cables/connectors. Product descriptions are not sufficient evidence.
2. Map those records onto **active commerce_products and variants** for
   local real-time stock, exact integer Toman prices, and safe cart mutations.
   The existing sample product `catalogId` links are NOT valid real-shop SKUs.
3. Require an admin verification/review step before publishing evidence;
   re-check when a revision changes. Use distinct `unknown` for missing info.
4. Cover database integration, contradictory fields, wrong connector/BIOS,
   missing specs, SSR/hydration and checkout against a real Postgres fixture.
   Human UAT and live inventory verification are still mandatory.

Never market the current demo collection as fully compatible or as live stock.

## Key files
- `app/pages/setup-builder.vue`: page, interactions, validation of persisted data and share links
- `app/data/setup/parts.ts`: sample products and typed hardware facts
- `app/utils/setupCompatibility.ts`: pure compatibility analysis
- `app/assets/css/setup-studio.css`: current studio layout and interaction artwork
- `app/assets/css/setup-product-focus.css`: focused product showcase styling
- `app/assets/css/setup-brand-filter.css`: current brand selection styles
- These styles are now loaded by `app/pages/setup-builder.vue`, not from the global Nuxt stylesheet. The earlier unused `setup-builder.css` prototype was removed by DZ-PERF-001.
- `tests/setup-builder-browser.mjs`: Playwright smoke/regression test

## Checks before PR merge
```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
node tests/locale-browser.mjs
node tests/motion-browser.mjs
node tests/setup-builder-browser.mjs
```

Future iteration: real product detail images, three.js/WebGL scene, inventory-backed price and
stock, manufacturer-spec compatibility import, case airflow/cable/PCIe connector details, full
build checkout and authenticated save/sync. Do **not** claim these are implemented in this MVP.
