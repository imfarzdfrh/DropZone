# DropZone — Home Hot Deals

**Route:** `/` — new section after the category shortcuts.

## Behavior

- A bold dark/amber/coral **Hot deals / تخفیف‌های داغ** area highlights
  at most four eligible products (highest discount percentage first).
- A product is eligible **only when** its optional `compareAtPrice` exists,
  is finite, and exceeds its current `price`. Invalid, missing, or equal
  values never receive a sale badge.
- The existing `ProductCard` shows a discount badge, current price, struck
  pre-discount price, and sample savings for eligible products, everywhere
  that card is reused.
- A link **View all deals** leads to `/shop?collection=deals`. The catalog
  filters this collection and supports category, search, budget and sorting.
- RTL/Farsi and LTR/English labels, visible focus, and mobile layouts are
  included. Ambient pulses honor `prefers-reduced-motion: reduce`.
- Cart and wallet **always use** `price`, the actual current line-item
  amount, not the previous comparison price. Existing catalog IDs stay stable.

## Demo / data source

There is currently no live pricing or promotion API. For this preview, seven
physical products in `app/data/demo/products.ts` have *illustrative* values
in the `compareAtPrice` property. All such discounts are marked clearly as
**demo offers**, not real savings, expiring sales or available inventory.
No countdown timers, false scarcity indicators or invented stock numbers.

When a real backend is available, map verified vendor prices, true original
prices and validity dates into these fields and replace sample values.

## Files

- `app/types/product.ts`: optional `compareAtPrice`.
- `app/utils/discounts.ts`: pure discount validation, percentage/savings,
  ranking helpers.
- `app/data/demo/products.ts`: illustrative markdowns.
- `app/components/HomeHotDeals.vue`: homepage section.
- `app/components/ProductCard.vue`: reusable sale information.
- `app/pages/index.vue`, `app/pages/shop.vue`, `app/utils/catalog.ts`:
  data-driven list and dedicated collection route.
- `app/assets/css/hot-deals.css`: desktop/mobile/RTL/reduced-motion.
- `app/i18n/fa.ts`: Persian labels.
- `tests/discounts.test.mjs`: math, validation, catalog filters.
- `tests/hot-deals-browser.mjs`: SSR, storefront, cart, language and viewport
  regression.

## Required checks before merging

```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
node tests/hot-deals-browser.mjs
node tests/storefront-browser.mjs
```
