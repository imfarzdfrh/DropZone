# DropZone — Theme readiness and CSS ownership (2026-11-10)

This stage prepares a reliable dark/light system without exposing a broken partial light theme. The changes are conservative and maintain the existing effective dark palette.

## Ownership
- `main.css @theme`: canonical Tailwind semantic color tokens (see DESIGN_SYSTEM_TOKENS.md).
- `store.css :root`: canonical *legacy* aliases `--ink`, `--paper`, `--muted`, `--line` and `--accent`. Their older, shadowed declarations in `main.css` are removed.
- `nuxt.config.ts` loads `main.css` before `store.css`; legacy values stay unchanged.
- `focus-fields.css` now sources its default background from semantic `--color-surface` with the exact old hex fallback.

## Run the read-only theme inventory
```bash
npm run audit:theme
npm run audit:theme -- --json
```

Counts of literal colors, cross-file root variables and mode-syntax are *static candidates*, not proof of duplicates, dead CSS or working light mode. The script does not modify files and does not connect to the database.

## Remaining work to enable light mode safely
- Audit hardcoded dark backgrounds/foregrounds, neon decorations, overlay layers, hover and focus states per route, including the product gallery and checkout.
- Define semantic light tokens with adequate contrast, plus RTL/LTR typography and component-specific overrides.
- Decide an SSR-compatible preference policy that avoids flash of incorrect theme and hydration mismatch; do not directly read localStorage during server rendering.
- Test at 360, 390, 768, 1024 and 1440 px, Persian and English, light and dark, keyboard and reduced motion.
- Keep payments disabled; no auth, cart, database, wallet or checkout changes are part of this CSS cleanup.

**Important:** A site-wide light-mode switch is not enabled by this patch.


## 2026-11-10 — Initial stylesheet review and one safe duplicate removal

The static CSS inventory of the `192d606` baseline showed 22 stylesheets. Literal color candidate counts (not unique colors, violations, or transferred bundle bytes) prioritized `main.css` (290), `setup-studio.css` (195), `setup-stitch.css` (183), and `account-dashboard.css` (164). A repeated selector is not necessarily duplicate CSS: it may apply in distinct breakpoints, cascade layers, languages or interaction states.

A new audit ranking now tracks three **narrow** declaration families (background/background-color, text color, border/border-color) using static source parsing. It excludes gradients declared in background-image, shadow effects and some other specialized properties; use browser comparisons before removing any rule.

The `store.css` top-level `body` rule previously repeated `background: var(--dz-bg)`; `main.css body` already declares `background: var(--ink)`, while `store.css :root` sets `--ink: var(--dz-bg)`. The latter declaration remains; only the identical body-background override was removed. The font-size and line-height declarations remain unchanged. Regression tests enforce the alias chain and the single background owner.

This is not a measurable performance gain by itself and does not activate light mode. Next target: `main.css`/Setup Builder color overrides, *per component and breakpoint* after screenshot comparison and FA/EN review.


## 2026-11-10 — Conservative breakpoint de-duplication

Four rule declarations were identified as exact redundant overrides in their current cascade:

- `main.css`: `.catalog-grid .product-art { height: 250px; }` repeated under max-width 1000px when the global base is already 250px. The narrower 178px and 152px overrides remain.
- `main.css`: `.auth-mobile-brand { display: none; }` repeated under the mobile breakpoint despite an existing top-level `display: none`. The default rule remains.
- `setup-studio.css`: `.studio-stage-mode { display: none; }` at max-width 790px repeated the max-width 1270px rule, whose range already includes every max-width 790px viewport. The original hidden-state owner remains.
- `setup-stitch.css`: the earlier mobile `.studio-page .focused-product-stage` 490px/135vw/570px sizing was overwritten by an identical later mobile rule in the same stylesheet. Removed the earlier one, retaining the visual offsets and final winning rule.

These are **source-level cascade equivalence findings**, not evidence of a measured performance difference. Source regression checks in `tests/css-duplicate-breakpoint-contract.test.mjs` preserve the final declarations, their breakpoint intent and key dependent sizing rules. GitHub CI and visual setup-builder/product/auth UAT remain release gates.

Other selector repeats, including apparently identical values under **disjoint breakpoints** and RTL/hover variants, were intentionally left untouched.


## 2026-11-10 — Narrow-screen cascade cleanup

After `2a487f0` passed GitHub CI, source review identified six shadowed CSS declaration blocks with the same final responsive behavior:

- `main.css` contains multiple separate `@media (max-width: 370px)` sections. The earlier shop stamp size `76px` and heading `29px`, cart-line three-column grid, and cart-thumbnail width `54px` were all superseded by rules with the same media condition and selector later in the file (`68px`, `28px`, two columns, and `54px`). Deleted only the four earlier rules; later winners and the other narrow-screen layout rules remain unchanged.
- `home-refined-layout.css` applied shortcut logo `margin: 0` and icon `position: static; margin-inline-start: auto` at `max-width:1199px`. Narrower `max-width:600px` repeated the same declarations without any intervening override. Deleted only those two unnecessary smaller-breakpoint rules, retaining the wider owner and mobile column layout.

A source-level regression `tests/css-mobile-cascade-dedup.test.mjs` guards those values and inheritance. No page logic or payment/cart/database code was modified. A passing GitHub CI and visual checks are still required; a CSS-source reduction is **not** a measured runtime improvement and is not a light-mode release.

## 2026-11-10 — Real-browser narrow mobile CI gate

The existing demo-browser UAT already checked 320px, 390px, 768px and 1440px (Persian), with an English 390px smoke. Its workflow was pull-request-only or manual, while approved CSS changes are committed directly to main. This left main-branch CSS changes without automatic screenshot artifacts.

The frontend-readiness workflow now triggers on frontend changes pushed to main as well as PRs and manual runs. The browser script checks a 370px viewport in the Persian matrix and adds English 320px and 370px checks alongside existing 390px coverage. Existing horizontal-overflow assertions cover home, shop, cart, checkout, setup builder and account settings.

At 320px and 370px, both languages capture full-page PNGs for home, shop, cart and setup builder, with animations disabled. Artifacts remain available under the workflow's dropzone-frontend-visual-uat upload step. These screenshots are for manual review; no pixel-perfect automated image comparison or true light-mode verification is claimed.

Await successful browser CI and inspect screenshots before declaring responsive UAT complete. This stage changes test coverage and CI only, not customer UI styling, application routes, cart behavior or financial data.
