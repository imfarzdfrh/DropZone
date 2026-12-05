import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

test('product-specific CSS is not bundled as a global Nuxt style', () => {
  const block = read('nuxt.config.ts').match(/\bcss:\s*\[([\s\S]*?)\]/);
  assert.ok(block);
  assert.doesNotMatch(block[1], /product-detail\.css/);
});

test('live and localized demo product routes load the existing product stylesheet', () => {
  assert.match(read('app/pages/products/[slug].vue'),
    /<style src="\.\.\/\.\.\/assets\/css\/product-detail\.css"><\/style>/);
  assert.match(read('app/components/ProductDetailPage.vue'),
    /<style src="\.\.\/assets\/css\/product-detail\.css"><\/style>/);
  assert.match(read('app/pages/product/[slug].vue'), /<ProductDetailPage\b/);
  assert.match(read('app/pages/fa/product/[slug].vue'), /<ProductDetailPage\b/);
  assert.match(read('app/assets/css/product-detail.css'), /\.dz-gallery-lightbox/);
});

test('homepage hero uses the final palette and geometry from the initial global CSS bundle', () => {
  const cssConfig = read('nuxt.config.ts').match(/\bcss:\s*\[([\s\S]*?)\]/);
  assert.ok(cssConfig, 'Nuxt must declare its global stylesheet list');
  const styles = [...cssConfig[1].matchAll(/['"]~\/assets\/css\/([^'"]+)['"]/g)]
    .map((match) => match[1]);
  const neonIndex = styles.indexOf('neon.css');
  const heroIndex = styles.indexOf('home-hero.css');
  assert.ok(neonIndex >= 0 && heroIndex > neonIndex,
    'Homepage hero must override the base neon hero before the first paint');
  assert.equal(styles.filter((name) => name === 'home-hero.css').length, 1);
  assert.ok(!styles.includes('home-content.css'), 'Below-the-fold styles stay route-local');
  assert.ok(!styles.includes('setup.css'), 'Setup styles stay route-local');

  const page = read('app/pages/index.vue');
  assert.doesNotMatch(page, /<style[^>]+home-hero\.css/);
  assert.match(page, /<style src="\.\.\/assets\/css\/home-content\.css"><\/style>/);
  assert.match(read('app/pages/setup-builder.vue'), /<style src="\.\.\/assets\/css\/setup\.css"><\/style>/);

  const css = read('app/assets/css/home-hero.css');
  const showcaseIndex = css.indexOf('/* ===== Showcase hero ===== */');
  const layoutIndex = css.indexOf('/* ===== Final homepage layout ===== */');
  assert.ok(showcaseIndex >= 0 && layoutIndex > showcaseIndex,
    'The final hero geometry must override the showcase defaults from the start');
  assert.match(css.slice(showcaseIndex, layoutIndex),
    /\.dz-store \.dz-showcase-hero\s*\{[\s\S]*?linear-gradient\(118deg, var\(--color-primary-foreground\)/);
  assert.match(css.slice(layoutIndex),
    /\.dz-store \.dz-showcase-hero\s*\{[\s\S]*?max-width: 1280px/);
});
