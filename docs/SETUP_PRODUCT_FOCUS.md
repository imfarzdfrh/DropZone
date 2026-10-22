# DropZone Setup Builder: focused product preview

This change replaces the entire three-dimensional-looking **room scene** in
`/setup-builder` with a single, large preview of the **currently selected item**.

## UX
- Select **Monitor** -> one large monitor illustration, model name, specs (e.g.
  27-inch / QHD / **180 Hz**) and demo price. Select the 24-inch model and
  the refresh-rate display updates to **165 Hz**.
- Select **Keyboard / Mouse / Case / Desk** -> the center shows that category
  alone, not the entire gaming room.
- Select **PC build -> CPU / GPU / motherboard / RAM / PSU / cooler / SSD** ->
  the center changes to dedicated illustrations and context-specific specs.
- Selecting a different model within the same category updates center model
  name, color accent, description, price and specs together.
- Removing a model shows an honest empty state rather than pretending a
  selection exists.
- A brief crossfade/slide animation respects
  `prefers-reduced-motion: reduce`.
- RTL Persian and LTR English are supported; the existing side panels,
  compatibility engine, save/share, price totals and catalog-only cart work
  remain unchanged.

## Source of images and data
- Existing category artwork is reused for monitor, keyboard, mouse, desk and
  case from `public/images/catalog/*.svg`.
- New *illustrative* SVG assets for motherboard, CPU, graphics card, RAM, PSU,
  cooler and SSD are in `public/images/setup/*.svg`.
- **These are category concept illustrations, not exact model photographs.**
  Hardware demo metadata and prices are illustrative, not confirmed vendor
  specifications or real product offers.
- `app/utils/setupShowcase.ts` maps categories to artwork and builds
  bilingual spec cards from the demo inventory's fields.
- A later real-product-media phase can give each actual SKU its exact
  manufacturer image and authoritative specifications.

## Core files
- `app/components/setup/SetupProductShowcase.vue`: focused product and spec
  presentation.
- `app/pages/setup-builder.vue`: replaces the former room component
  with the selected-item preview.
- `app/assets/css/setup-product-focus.css`: artwork stage, responsive spec
  grid, crossfade and RTL/reduced-motion styles.
- `tests/setup-builder-browser.mjs`: smoke checks SSR, model swaps,
  monitor refresh rates, RGB style, compatibility, persistent builds, cart,
  RTL/mobile and reduced motion.

## Required checks before merge
```bash
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
node tests/setup-builder-browser.mjs
```

This implementation doesn't introduce a photorealistic 3D renderer or claim
it can verify motherboard BIOS versions, memory QVL, PCIe power connectors,
or actual FPS.
