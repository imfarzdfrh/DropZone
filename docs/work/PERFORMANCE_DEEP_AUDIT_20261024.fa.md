# DROPZONE — Work Package: Deep Performance Audit & Safe Cleanup

**Task:** DZ-PERF-001  
**Date:** 2026-10-24  
**Repository:** `imfarzdfrh/DropZone`  
**Target work branch:** `work/performance-deep-audit-20261024`  
**Frozen starting point:** `main@4eb07bc9c3c4f59307d9d47f9a42f83aa0a6fa9f`  
**Status:** READY FOR IMPLEMENTATION BY CHATGPT WORK — this document is a task specification, **not** a claim that optimization is implemented.

## 1. Mission

Audit **the entire Nuxt 4 / Vue 3 DropZone repository** for measurable performance issues, unnecessary work, legacy/dead code, duplicated styles/components/helpers, heavy effects and avoidable loading. **Implement and test actual fixes**, not just a written audit. Focus strongly on choppy homepage animations, mouse movement, scrolling, sticky header, menu transitions, cart, product listing and setup builder. Reduce initial cost and unnecessary CPU/GPU/DOM work while preserving the existing website, its identity and user functionality.

**NON-NEGOTIABLE: NO VISUAL REDESIGN.** The current state of `main@4eb07bc9c3c4f59307d9d47f9a42f83aa0a6fa9f` is the visual/functional source of truth (unless newer owner changes must be integrated safely). Maintain pixel-equivalent appearance to the extent possible, including current 3D/floating gaming Hero, its **size, placement, composition**, animation character, section order, glass/neon effects, typography, responsive breakpoints, dark palette, site header, cart, search, categories, sidebar, setup builder and admin. If removing a costly effect, recreate an almost identical-looking cheaper version rather than removing the design. Respect Persian RTL / English LTR. No arbitrary color, spacing, layout, route, SEO, content, catalog or copy changes.

## 2. Branch/workflow safety

1. Start by fetching `origin`, identifying exact HEAD of main and this task branch, comparing them, inspecting local/remote working tree and checking for concurrent changes. **Never overwrite the owner's uncommitted changes.** If main advanced, integrate intentionally and report base/current SHA.
2. Work **on this dedicated branch**; **do not commit directly to main, do not automatically merge and do not delete other branches**. Commit coherent, reviewable implementation changes with descriptive messages. Avoid unrelated mass-formatting.
3. Snapshot representative current pages **before changing any CSS**, in desktop/mobile and FA/EN. Save reproducible screenshot/metric paths (artifacts may stay in CI or local test outputs; do not commit huge binary files unless necessary).
4. Do not delete database migrations, seeds, security checks, admin permissions, production endpoints, accessibility behavior, tests, docs/historical decisions or other working logic merely because a static search looks unused. Verify imports, dynamic Nuxt auto-imports/routes, CSS runtime selectors, `v-if` conditions, locale variants and test expectations.
5. No new heavy dependencies unless clearly justified. Avoid destabilizing Nuxt 4 server/client hydration. Do not mask type/lint errors or disable tests as an optimization.

## 3. Known leads to VERIFY, not assumptions

These observations came from a source audit of the older `main@434b157`; re-check against current commit first:

- `nuxt.config.ts` globally registers roughly 15 stylesheets, including setup-only CSS, product-detail, cart premium and homepage-specific styling. Find **safe** route/component-scoped splitting; consider critical CSS/loading behavior and verify style ordering to avoid regressions. The total unminified source CSS was around 239 KB; this is **not the browser-transfer size**.
- `app/plugins/motion.client.ts`: global `MutationObserver` on body subtree schedules full-document selector scans; `pointermove` uses `getBoundingClientRect()` and writes `--dz-pointer-x/y` during mouse movement. Check if observers/listeners are lifecycle-safe, unnecessary on some routes, and cause style recalculation/paint; prioritize bounded observation, direct scan of added nodes, avoiding repeated layout reads and cleanup.
- `app/assets/css/motion.css`, `neon.css`, `focus-fields.css`: repeated/infinite animations; conic-gradient sweep on focused inputs/search; large glow gradients; pointer-follow product card glow; hover filters/drop-shadows; sticky translucent header with `backdrop-filter: blur(12px)`. Profile Paint / Composite / GPU impact. Retain aesthetic/accessibility.
- `app/assets/css/home-showcase-hero.css` + `app/pages/index.vue`: floating island, gamepad, headset, moving layers with `filter: drop-shadow(...)` and multiple infinite transforms. Check compositing layer count, rasterization, paint area and mobile GPU. Old `.dz-hero` base styles may still apply underneath.
- `app/assets/css/main.css` (thousands of lines) plus `store.css`, `motion.css`, `neon.css` and newer feature CSS contain legacy/overlapping style rules. Candidate old-only selectors such as `.hero-headset`, `.hero-floating`, `.site-header`, `.tactical-emblem` need real usage checks across pages, components, media queries and runtime states. CSS overrides and media variants are **not** automatically duplicates.
- `tests/motion-browser.mjs` may still assert the old `.dz-hero-hud` and direct `.dz-hero-art > img` animation although homepage switched to `.dz-showcase-*`. Update stale browser tests to validate the present design and reduced-motion behavior.
- `app/pages/index.vue` renders live catalog/hot deals **and** explicitly labeled demo featured/popular sections when commerce is enabled. Those are intentional product behaviors; do not silently remove them to win a benchmark. Consider below-fold scheduling, native image lazy-load and `content-visibility` only with accessibility and layout safety.
- `app/app.vue` mounts the support widget on most routes; inspect its actual cost and defer expensive content safely if appropriate.
- Nuxt dev server / HMR / Vue devtools may feel slower than `nuxt build && nuxt preview`; test **production mode** before attributing all lag to application code.
- Check `useCart`, account/wishlist/locale composables for redundant watchers, storage writes, event leaks; API and PostgreSQL queries for latency separately from animation jank. Don't change SQL contracts/migrations without proof and tests.
- Check runtime bundle dependencies, route chunks, image/font loading, SVG complexity, duplicated JS modules, repeated API fetches, hydration mismatches and network waterfall. Maintain the current live commerce/Admin functionality.

## 4. Required investigation and measurement

**First create a baseline, then optimize, then measure again** on the same machine/browser/viewport/conditions.

- Inspect `package.json`, full app tree, plugins, composables, Nuxt config, components, styles, pages, API routes, scripts, tests and recent Git history. Make a concise mapping of actively-used vs candidate-dead CSS/JS assets.
- Start with `npm ci` where appropriate, then standard `npm run dev` to reproduce and `npm run build && npm run preview` for representative performance results. Use a real running environment and Playwright Chromium/Chrome DevTools where available; respect system/network limits.
- Capture at least: load/hydration symptoms; request count and transferred JS/CSS/assets; main-thread scripting/style/layout/paint cost, long tasks, input responsiveness, scroll/mouse animation smoothness or dropped-frame stats; layout shifts; repeated observer callbacks; and LCP/CLS as available. Report actual measurements with conditions, not guessed percent improvements.
- Test at **1440×900 desktop, 390×844 mobile**, both FA RTL and EN LTR, with reduced motion on and off. Include: homepage above fold and below fold, sticky scroll, hover product cards, search focus, category dropdown and close, shop filters/search, real/dummy product detail, hot deals, cart, auth, profile, support widget, setup-builder and admin. Check API latency independently if database is connected.
- Run two or more comparable trials and state run-to-run variability. Profile with browser Performance, Rendering/Paint flashing or Playwright tracing/CDP if possible; browser screenshot comparison should use stable waits, same fonts/data and reduced-motion to avoid false positive pixel differences. If Chromium/DB is unavailable, do every independent audit/fix and give the exact owner commands and expected outputs; **never invent browser benchmarks**.

## 5. Implementation — Fix, don't just recommend

Implement the best-evidence bottlenecks in priority order:

1. **Runtime/animation:** remove redundant pointer work, avoid reading layout in every pointer frame when possible; constrain observers to meaningful subtrees/route events and disconnect them when appropriate. Avoid forcing recalc/layout and unintended duplicated callbacks.
2. **GPU/CSS:** favor `transform`/`opacity` compositing; avoid infinite paint-heavy animation of `filter`, `box-shadow`, `background`, gradients, `top`, etc.; reduce overly large blur/drop-shadows where a visually equivalent static shadow or pseudo-layer works. Restrict `will-change` to proven, short-lived benefits (do not blanket force GPU layers). Respect `prefers-reduced-motion` and devices with limited input/rendering capabilities.
3. **Styles/assets:** split page-specific styles from global bundle **safely**; preserve CSS cascade/precedence, SSR and route transitions. Eliminate confirmed unused CSS, components, imports, assets and exact duplicated declarations only after verifying coverage. Avoid broad deletion of historic styles still used in account/auth/admin/mobile.
4. **Data/component work:** reduce unnecessary watchers/renders/network calls and lazy-load appropriate noncritical UI while preserving first paint, SEO, hydration, API contracts, wishlist/cart persistence and user-interaction behavior.
5. **Maintainability:** add regression/performance checks to prevent heavy animations or dead global CSS from being reintroduced. Fix outdated tests to match current hero and design (don't simply skip assertions).

Be systematic: document each major cleanup candidate, why it's unused, how that was verified, and which behavior could have been impacted. If the visual-fidelity risk is high and benefit negligible, **do not change it**.

## 6. Hard acceptance / Do Not Break

- No meaningful visual differences at desktop/mobile, FA/EN; current homepage Hero **unchanged in size/layout and scene**, no unexpected blank gaps, no missing hover/menu/glass styling. Smoothness improvements are allowed; major animation/design replacement is not.
- No regressions in real commerce catalog, deals, product gallery/details/SEO, shopping cart, user/auth/profile, support, setup builder, checkout and **admin panel** (including categories, brands and product forms). Do not revert new features while refactoring.
- No console or hydration errors; no broken navigation or click targets; no HTTP failures introduced; keyboard accessible menus; reduced-motion accessible state.
- Tests: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` and relevant browser integration tests. Investigate failures from stale tests vs new regressions, document them accurately. If DB-dependent tests can't run, include exact prerequisites and owner commands. Don't run irreversible migrations or production deploys autonomously.
- Performance: before/after measurements must show a meaningful verified improvement in identified bottleneck(s), or explain precisely why not. No fixed percentage claim without instrumentation.

## 7. Final Work deliverables

1. Actual code changes committed to **this branch**; report resulting SHA(s) and concise changed-file summary. Do not leave work at just an audit report.
2. `docs/performance/DZ-PERF-001-REPORT.fa.md`: root cause(s) ranked by evidence; before/after numbers, environment/browser viewport/config, screen and trace locations, removed/retained legacy code table, test results, risks and any limitations. Clearly distinguish confirmed measurements from hypotheses.
3. Updated or new tests and documentation where needed, with instructions to reproduce performance comparisons.
4. PR against `main` ready for owner review; **do not merge until owner reviews visual screenshots and functionality**. State explicitly if concurrent main commits require reconciliation.
5. If any final system/browser/DB test cannot be performed, supply executable terminal commands, SHA, exact success conditions and log/screenshot location for the owner.

**Owner intent:** complete the cleanup end-to-end, without repeated micro-approvals; retain the site's appearance and behavior. Escalate only genuine blockers or major trade-offs.
