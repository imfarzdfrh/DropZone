# DropZone UI color contract — 2026-11-10

This document records the **existing effective dark-theme palette**, not a new light theme or a visual redesign. All customer-facing financial, admin, and storefront behavior must stay unchanged by this work.

## Semantic Tailwind colors

The single source for Tailwind's `--color-*` semantic definitions is the `@theme` block at the beginning of `app/assets/css/main.css`. Before this migration, `app/assets/css/store.css` overrode eight of those variables on `:root`. The following values are copied from those existing **effective** overrides, not newly invented colors:

| Token | Existing effective value | Purpose |
| --- | --- | --- |
| `--color-background` | `#101419` | Base UI background |
| `--color-surface` | `#191f26` | Controls and cards |
| `--color-foreground` | `#f2f0e9` | Primary foreground text |
| `--color-muted` | `#adb5bf` | Secondary text |
| `--color-border` | `#333d47` | Shared control borders |
| `--color-primary` | `#ee9b00` | Commerce actions |
| `--color-primary-hover` | `#e09f3e` | Hover action overlay |
| `--color-primary-foreground` | `#171a1e` | Text on commerce actions |

The separate `--color-muted-foreground` and `--color-danger` values are intentionally unchanged.

## Legacy and specialized palettes

The older storefront's `--dz-bg`, `--dz-surface`, `--dz-raised`, `--dz-border`, `--dz-text`, `--dz-muted`, `--dz-accent` and layout tokens remain in `store.css`; do not bulk-delete or rename them. In particular, `--dz-accent: #efac49` is the decorative **brand** amber, not the action `--color-primary: #ee9b00`. They intentionally differ.

Neon accents are in `neon.css`; accessibility focus colors are in `ux-polish.css`. Other route stylesheets contain specific overrides that remain untouched until each page is audited.

## Accessibility gate

`tests/color-token-contract.test.mjs` checks that this effective palette is defined once in the semantic color layer and tests normal text contrast of primary, muted, and button foreground/background pairs against WCAG AA's 4.5:1 contrast threshold. This is a **limited token-level check**, not a full browser accessibility audit.

## Light-mode status and next steps

The current CSS still declares `color-scheme: dark` and numerous explicit dark backgrounds in legacy and page-specific selectors. There is no complete light/dark theme toggle to claim as working. Before shipping one, audit those selectors, create a truly coherent light palette, use a server-consistent preference strategy to avoid first-paint flashes, and verify screenshots in FA/EN across desktop/mobile.

## Shared editable control classes

`app/utils/uiFieldClasses.ts` now owns the static Tailwind class lists shared by `Input`, `Select`, and `Textarea`: border/surface/text, disabled/focus behavior, color transitions, and error border. Utility names remain literal so Tailwind v4 can discover them. Each component retains its own sizing, native value handling, localization and resize behavior. The existing animated focus-border stylesheet remains responsible for the neon trace.

This reduces repeated markup without enabling a new theme, changing store data, or making claims about network CSS reduction. The static test `tests/ui-field-classes.test.mjs` protects these contracts.

The next safe migration unit is one reusable control or one route at a time. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, plus responsive browser UAT and screenshot comparisons before considering broader CSS deletion.


## 2026-11-10 — Reusable UI accessibility and motion polish

- `Card.vue` preserves the neon border/shadow hover state, but applies hover translation only when motion is allowed and disables transitions for reduced-motion preferences. No default-palette or sizing changes.
- `Label.vue` uses logical `ms-1` spacing for the visible required marker instead of physical left margin; this works for both English LTR and Persian RTL.
- `Drawer.vue` provides a localized accessible close label from the drawer title (for example Close Categories / بستن دسته‌بندی‌ها). Native dialog semantics, Escape behavior and overflow restoration remain intact.
- `tests/ui-component-accessibility.test.mjs` protects these component-level contracts. It is limited source-level coverage and not a full screen-reader/device audit.

No pricing, customer, cart, checkout or DB logic changed. Existing baseline browser and live-commerce CI passed; this new commit requires its own CI and RTL/reduced-motion visual spot-check.

## 2026-11-10 — Shared card and form spacing aliases

The composable Card components previously repeated Tailwind `p-6` / `px-6` / `pb-6` classes for exactly the same 1.5rem inset. `store.css :root` now owns `--dz-card-inset: 1.5rem`, consumed as literal Tailwind arbitrary utilities by `CardHeader`, `CardContent`, and `CardFooter`. The original header flex/gap, content/footer padding directions and DOM semantics remain unchanged.

FormField's error and helper text previously both used `mt-2` (0.5rem). The matching `--dz-field-feedback-gap: 0.5rem` alias is now shared by both states. It does not alter error priority, localization or form validation. `tests/ui-spacing-token-contract.test.mjs` enforces the original values and component contract.

Both tokens are added to the existing dark-storefront stylesheet because it already owns the `--dz-*` legacy aliases and loads globally after `main.css`. These are **layout values**, not a light-theme color palette; using these tokens does not enable light mode or resolve hardcoded dark colors. No visual/performance gain is claimed until browser QA.
