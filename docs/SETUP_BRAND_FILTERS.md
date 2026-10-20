# DropZone / Setup Builder — category-aware brand filters

## Scope

Each of the 12 existing builder categories now has its own independently
selected brand facet. Tabs are presented directly above the demo model cards:

- GPU vendors: **NVIDIA / GeForce**, **AMD / Radeon**, **Intel / Arc**.
- CPU vendors/families: **AMD / Ryzen**, **Intel / Core**. Ryzen and Core are
  processor families, not additional manufacturer companies.
- Motherboards: ASUS, MSI, Gigabyte, ASRock, BIOSTAR.
- Other existing builder categories — desk, monitor, keyboard, mouse, case,
  RAM, PSU, CPU cooling, and storage — have their own manufacturer lists.

The directory `app/data/setup/brands.ts` is intentionally separate from
`app/data/setup/parts.ts`. A listed brand does **not** mean its products
are stocked or connected to a live product API.

### Data accuracy

- The previously unbranded product examples retain the **Demo / unbranded**
  brand. We do not relabel sample products as Logitech, ASUS, etc.
- Existing named demo motherboards/CPUs and GeForce/Radeon GPUs are tagged by
  their actual motherboard manufacturer or processor/GPU-chip vendor.
- One Intel Arc B580 **illustrative demo** option is present to demonstrate
  the Intel filter; sample dimensions, wattage and price are not manufacturer
  verified. Its catalog ID is intentionally absent, so it cannot be purchased.
- Brand chips show **demo option counts, not store stock**. Empty brands remain
  selectable and display a bilingual empty state with an All Brands reset.
- Filters do not automatically replace/remove the customer's saved selection.
  A notice explains when the active filter excludes the selected model.
- Incompatibility checks still run through the existing
  `app/utils/setupCompatibility.ts` before recommendations. A candidate is
  recommended only if it passes the rules currently implemented.
- Filter state is validated against the per-category directory before reading
  localStorage `dropzone-setup-brand-filters-v1`, and is reset with the rest
  of the demo setup. Shared build URLs still only use validated item IDs.

## Files
- `app/data/setup/brands.ts` — localized per-category directory and pure
  filtering function.
- `app/data/setup/parts.ts` — explicit brand on every sample part.
- `app/components/setup/SetupBrandFilter.vue` — accessible brand filter with
  counts and pressed state.
- `app/pages/setup-builder.vue` — filtered model cards, empty-state and
  compatibility-aware recommendations in active brand scope.
- `app/components/setup/SetupProductShowcase.vue` — selected part's brand.
- `app/assets/css/setup-brand-filter.css` — responsive purple UI.
- `tests/setup-builder-browser.mjs` — brand, model and compatibility checks.

## Pre-merge checks

```bash
npm ci
npm run lint
npm run typecheck
npm run build
node tests/setup-builder-browser.mjs
```

The full manufacturer/model catalog and purchase inventory will require a
verified provider API/import, supported SKU details and stock/prices. They are
not claimed in this implementation.
