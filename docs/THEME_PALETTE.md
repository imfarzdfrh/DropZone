# DropZone color system

Edit `app/assets/css/theme.css` to change the application palette. The 14 literal base colors are the editable UI palette, including black and white. Fixed external social brand gradients and glows are defined separately in the same file under `--brand-*` and must not be derived from the primary accent. Tailwind semantic utilities (`bg-primary`, `text-foreground`, `border-border`, `text-danger`, etc.) use the same palette as legacy CSS (`var(--color-primary)`).

Use a semantic token for new UI. Use `color-mix(in srgb, var(--color-primary) 20%, transparent)` for translucency, and the centrally derived `*-shade-*` / `*-tint-*` tokens for tonal variants. Do not introduce local HEX/RGB colors. Do not change product photo assets or brand artwork simply to change the UI theme.

The palette is imported by `main.css`, before the legacy storefront styles. The `--dz-*` aliases in `store.css` point to the same semantic values. The Setup Builder model accents use palette references rather than separate color literals.

Run `npm test` and `npm run audit:theme` after changing the palette. Browser review is needed for contrast, gradients, status colors, and responsive layouts. The current palette is dark; a light palette is not implemented by this migration.

## Shared glass surfaces

The `--dz-panel-*` values in `theme.css` control the translucent gradient, transparent decorative edge and subtle ambient shadows for shared `Card.vue` and legacy storefront, account, checkout, builder and admin panels. Keep layout, radius, state-specific colors and artwork independent. Do not apply a separate backdrop blur to every product tile; preserve existing intentional overlays and media treatments.

Decorative box edges now use `--dz-panel-border: transparent` to retain layout without a visible stroke. A small neutral ambient glow replaces the stroke. `ui-controls.css` also applies this policy to named legacy panels and controls, including scoped page styles. Editable fields and their wrappers keep the existing border/focus behavior. Selection and conflict indicators retain tinted backgrounds or glows, and forced-colors mode is excluded from the override.
