# DropZone — purple gaming studio redesign

> Historical design record. The inline SVG scene and its hotspots were superseded by `SetupProductShowcase.vue`; DZ-01.5 removes the unused implementation and its dedicated styles. The original implementation remains in Git history. This document describes the earlier design, not the current runtime.

The existing setup configurator is visually redesigned to match the supplied
three-column dark/purple reference, while keeping real selections and basic
hardware compatibility checks operational.

## Layout
- **Left**: compact category buttons and a two-column equipment library. Models
  are selectable, with selection highlights and compatibility warnings.
- **Center**: interactive gaming room, built as an inline scalable SVG with
  desk, ergonomic chair, monitor, keyboard, mouse, RGB-lit PC case, neon
  shelves and purple ambient lighting. Five real HTML hotspot buttons select
  equipment, including a shortcut into the PC builder. It is a stylized
  illustration, **not a full photorealistic 3D/WebGL renderer**.
- **Right**: saved draft state, working lighting-color presets, current product,
  rule-based recommendation, parts and estimated wattage overview,
  save/share/cart actions.
- **Responsive**: at tablet widths the library moves below the stage; mobile
  stacks stage > equipment > controls. Both RTL/FA and LTR/EN are supported.

## Behavior preserved
- All existing part and compatibility rules are reused from
  `app/utils/setupCompatibility.ts`.
- A theme is saved with `dropzone-studio-light-v1` and the setup selection with
  `dropzone-setup-builder-v1` in localStorage. Shareable URLs still carry
  strictly validated part IDs only.
- Only products already present in the DropZone demo catalog can be added to
  the cart; arbitrary internal PC parts remain preview-only.
- Keyboard-accessible scene hotspots and visible focus rings; reduced-motion
  support disables ambient animation.

## Key changes
- `app/components/setup/SetupStudioScene.vue` — SVG artwork + live hotspots.
- `app/pages/setup-builder.vue` — three-column interactive studio.
- `app/assets/css/setup-studio.css` — styling, breakpoints, RTL, reduced motion.
- `nuxt.config.ts` — replaces unused builder stylesheet reference.
- `tests/setup-builder-browser.mjs` — updated smoke test.

## Validation to perform before merge
```bash
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
node tests/setup-builder-browser.mjs
```

The visual system is a design preview and contains illustrative hardware
specifications and prices. It should not be presented as verified inventory,
performance benchmarks, or guaranteed compatibility.
