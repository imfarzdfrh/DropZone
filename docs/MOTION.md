# DropZone immersive motion system

Branch: `feat/immersive-gaming-motion`

This is a progressive enhancement of the existing Nuxt 4 storefront; it does not change catalog data, cart logic, routes, or layout structure.

## Effects

- Warm orange/amber grid lighting and slow horizontal scan on the homepage hero.
- Subtle floating setup art, animated status HUD and glowing radar ring.
- Staggered text introduction on the first viewport.
- Scroll-activated entrance for product cards, category tiles, catalogs, banners, statistics, and cart lines.
- Mouse-follow ambient glow on hero and product cards (fine pointers only).
- Product-card lift, image depth, tile icon bounce, button press feedback, favorite glow, cart confirmation pulse.
- Menus animate **only on entry** so their dismissal remains immediate; drawer entrance and sidebar accordion motion.
- Lightweight route entrance fading without postponing navigation or hiding existing controls.

## Accessibility and performance

- No external animation library, canvas, webgl, background videos, or network assets.
- Animations operate primarily on opacity and transforms; IntersectionObserver triggers each reveal once.
- Animations **never hide content by default**, even when JavaScript is disabled.
- All ambient/interactive motion is disabled with `prefers-reduced-motion: reduce`.
- Touch devices do not receive hover-lift effects; keyboard focus rings remain visible.
- Event delegation uses a single pointer listener with requestAnimationFrame throttling.

## Validation

After installing the project's dependencies, run:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:storefront
node tests/motion-browser.mjs
```

Review desktop, tablet, and mobile layouts. Confirm keyboard opening/dismissal of category menus and account menus, dynamic product sorting/filtering, cart actions, and reduced-motion behavior in the browser's accessibility/emulation settings.

The animations are intentionally subtle for commerce usability: readable product prices, form inputs, navigation, and purchase controls have priority over visual spectacle.
