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
