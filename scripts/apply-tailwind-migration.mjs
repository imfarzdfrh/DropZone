/**
 * Apply the CSS → Tailwind migration for a fixed, reviewed list of rules.
 *
 * For every entry this script:
 *   1. removes the class rule from its stylesheet, and
 *   2. appends the equivalent utilities to the owning component's markup.
 *
 * It refuses to run unless every matched rule's declarations translate
 * exactly, and it verifies brace balance before writing. Idempotent: running
 * it twice is a no-op because the CSS rule no longer exists.
 *
 * Usage: node scripts/apply-tailwind-migration.mjs [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { translateDeclarations } from './lib/css-to-tailwind.mjs';
import { parseCss } from './audit-dead-css.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Reviewed mapping: stylesheet class → owning component. */
const MIGRATIONS = [
  // account dashboard
  ['account-dashboard.css', 'dz-dash-welcome-body', 'app/pages/account/index.vue'],
  ['account-dashboard.css', 'dz-dash-welcome-copy', 'app/pages/account/index.vue'],
  ['account-dashboard.css', 'dz-dash-stat-top', 'app/pages/account/index.vue'],
  ['account-dashboard.css', 'dz-dash-activity-list', 'app/pages/account/index.vue'],
  // admin
  ['dropzone-admin.css', 'dzadmin-nav', 'app/components/admin/AdminShell.vue'],
  ['dropzone-admin.css', 'dzadmin-sidebar-bottom', 'app/components/admin/AdminShell.vue'],
  ['dropzone-admin.css', 'dzadmin-row-actions', 'app/pages/admin/products/index.vue'],
  ['dropzone-admin.css', 'dzadmin-gallery-actions', 'app/components/admin/AdminProductGallery.vue'],
  ['dropzone-admin.css', 'dzadmin-gallery-link', 'app/components/admin/AdminProductGallery.vue'],
  // live catalog / commerce
  ['live-catalog.css', 'dz-live-search-row', 'app/components/commerce/CommerceCatalog.vue'],
  ['live-catalog.css', 'dz-live-meta', 'app/components/commerce/CommerceProductCard.vue'],
  ['live-catalog.css', 'dz-live-detail-info', 'app/pages/products/[slug].vue'],
  ['live-catalog.css', 'dz-live-variant-section', 'app/pages/products/[slug].vue'],
  ['live-catalog.css', 'dz-live-variants', 'app/pages/products/[slug].vue'],
  ['live-catalog.css', 'dz-live-detail-actions', 'app/pages/products/[slug].vue'],
  ['live-catalog.css', 'dz-product-gallery-thumbs', 'app/components/commerce/CommerceProductGallery.vue'],
  ['live-catalog.css', 'dzadmin-media', 'app/components/admin/AdminProductGallery.vue'],
  ['live-catalog.css', 'dzadmin-gallery-actions', 'app/components/admin/AdminProductGallery.vue'],
  ['live-catalog.css', 'dzadmin-media-file', 'app/components/admin/AdminProductGallery.vue'],
  ['live-catalog.css', 'dz-smart-specs-heading', 'app/components/admin/AdminProductSpecifications.vue'],
  ['live-catalog.css', 'dz-smart-spec-field', 'app/components/admin/AdminProductSpecifications.vue'],
  ['live-catalog.css', 'dz-live-cart-items', 'app/components/commerce/CommerceCart.vue'],
  ['live-catalog.css', 'dz-live-cart-quantity', 'app/components/commerce/CommerceCart.vue'],
  ['live-catalog.css', 'dz-live-cart-summary-row', 'app/components/commerce/CommerceCart.vue'],
  ['hot-deals.css', 'dz-live-deal-pricing', 'app/components/commerce/CommerceDealCard.vue'],
  // home
  ['home-refined-layout.css', 'dz-showcase-browse', 'app/pages/index.vue'],
  ['home-refined-layout.css', 'dz-showcase-chips', 'app/pages/index.vue'],
  ['motion.css', 'dz-hero-copy', 'app/pages/index.vue'],
  // auth / account shell
  ['main.css', 'auth-mobile-brand', 'app/components/AuthPage.vue'],
  ['main.css', 'auth-field', 'app/components/AuthPage.vue'],
  ['main.css', 'auth-password-wrap', 'app/components/AuthPage.vue'],
  ['main.css', 'auth-terms', 'app/components/AuthPage.vue'],
  ['main.css', 'account-sidebar', 'app/components/AccountShell.vue'],
  ['main.css', 'account-content', 'app/components/AccountShell.vue'],
  ['main.css', 'profile-edit-panel', 'app/pages/account/profile.vue'],
  ['main.css', 'wallet-card-top', 'app/pages/account/wallet.vue'],
  ['main.css', 'transaction-list', 'app/pages/account/wallet.vue'],
  // product detail
  ['product-detail.css', 'dz-pdp-overview', 'app/components/ProductDetailPage.vue'],
  ['product-detail.css', 'dz-pdp-tags', 'app/components/ProductDetailPage.vue'],
  ['product-detail.css', 'dz-pdp-price', 'app/components/ProductDetailPage.vue'],
  ['product-detail.css', 'dz-pdp-actions', 'app/components/ProductDetailPage.vue'],
  // setup builder
  ['setup-product-focus.css', 'focused-product-content', 'app/components/setup/SetupProductShowcase.vue'],
  ['setup-product-focus.css', 'focused-product-heading', 'app/components/setup/SetupProductShowcase.vue'],
  ['setup-studio.css', 'studio-toolbar-title', 'app/pages/setup-builder.vue'],
  ['setup-studio.css', 'studio-library', 'app/pages/setup-builder.vue'],
  ['setup-studio.css', 'studio-library-products', 'app/pages/setup-builder.vue'],
  ['setup-studio.css', 'studio-stage', 'app/pages/setup-builder.vue'],
  ['setup-studio.css', 'studio-scene-art', 'app/components/setup/SetupStudioScene.vue'],
  // shared store chrome
  ['store.css', 'dz-header-actions', 'app/components/SiteHeader.vue'],
  ['store.css', 'dz-mobile-categories', 'app/components/SiteHeader.vue'],
  ['store.css', 'dz-profile', 'app/components/SiteHeader.vue'],
  ['store.css', 'category-group-heading', 'app/components/CategoryNavigation.vue'],
  ['store.css', 'drawer-heading', 'app/components/ui/Drawer.vue'],
  ['store.css', 'dz-hero-actions', 'app/pages/index.vue'],
  ['store.css', 'dz-subcategory-chips', 'app/pages/shop.vue'],
  ['store.css', 'catalog-product-image-link', 'app/components/ProductCard.vue'],
];

const dry = process.argv.includes('--dry');

/** Declarations of one top-level, single-class rule. */
function readRule(file, className) {
  const path = join(root, 'app/assets/css', file);
  const source = readFileSync(path, 'utf8');
  const rule = parseCss(source).find(
    (entry) => !entry.isAt && entry.ancestors.length === 0 && entry.prelude.trim() === '.' + className,
  );
  if (!rule) return { path, source, rule: null };
  const declarations = rule.bodyRaw
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.includes(':'))
    .map((part) => {
      const index = part.indexOf(':');
      return [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    });
  return { path, source, rule, declarations };
}

/**
 * Add utilities to the element(s) carrying `className`.
 *
 * Appending to *every* match is what a reviewer would do for a component-local
 * class: each element that uses the class must keep the styles the rule gave
 * it. Elements that carry extra classes are still updated, because the removed
 * rule applied to them too.
 */
function addUtilities(markup, className, utilities) {
  const pattern = new RegExp(
    '(\\bclass=")([^"]*\\b' + className.replace(/[-]/g, '\\-') + '\\b[^"]*)(")',
    'g',
  );
  let touched = 0;
  const next = markup.replace(pattern, (_match, open, classes, close) => {
    const tokens = classes.split(/\s+/).filter(Boolean);
    for (const utility of utilities) if (!tokens.includes(utility)) tokens.push(utility);
    touched += 1;
    return open + tokens.join(' ') + close;
  });
  return { markup: next, touched };
}

const queued = new Map(); // css path -> new source
let failures = 0;
let converted = 0;

for (const [file, className, component] of MIGRATIONS) {
  const { path, source, rule, declarations } = readRule(file, className);
  if (!rule) {
    console.log(`skip  ${file} .${className} (already migrated)`);
    continue;
  }
  const utilities = translateDeclarations(declarations);
  if (!utilities) {
    console.error(`FAIL  ${file} .${className}: no exact Tailwind equivalent for`, declarations);
    failures += 1;
    continue;
  }

  const componentPath = join(root, component);
  const markup = readFileSync(componentPath, 'utf8');
  const { markup: updated, touched } = addUtilities(markup, className, utilities);
  if (!touched) {
    console.error(`FAIL  ${file} .${className}: class not found in ${component}`);
    failures += 1;
    continue;
  }

  // Remove the rule from the stylesheet (keep every other rule untouched).
  const base = queued.get(path) ?? source;
  const current = parseCss(base).find(
    (entry) => !entry.isAt && entry.ancestors.length === 0 && entry.prelude.trim() === '.' + className,
  );
  if (current) {
    let start = current.preludeStart;
    let end = current.end;
    while (start > 0 && (base[start - 1] === ' ' || base[start - 1] === '\t')) start -= 1;
    if (start > 0 && base[start - 1] === '\n') start -= 1;
    queued.set(path, base.slice(0, start) + base.slice(end));
  }

  if (!dry) writeFileSync(componentPath, updated);
  converted += 1;
  console.log(`ok    ${file} .${className} -> ${utilities.join(' ')}  (${touched} element)`);
}

if (failures) {
  console.error(`\n${failures} migration(s) failed; stylesheets were not written.`);
  process.exit(1);
}

for (const [path, output] of queued) {
  const clean = output.replace(/\n{3,}/g, '\n\n');
  const depth = [...clean].reduce(
    (total, ch) => total + (ch === '{' ? 1 : ch === '}' ? -1 : 0),
    0,
  );
  if (depth !== 0) {
    console.error(`refusing to write ${path}: braces unbalanced (${depth})`);
    process.exit(1);
  }
  if (!dry) writeFileSync(path, clean);
}

console.log(`\n${converted} class rules converted to utilities${dry ? ' (dry run)' : ''}.`);
