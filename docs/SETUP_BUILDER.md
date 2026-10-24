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
