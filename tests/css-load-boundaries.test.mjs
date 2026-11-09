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
  const cssConfig = read('nuxt.config.ts').match(/\\bcss:\\s*\\[([\\s\\S]*?)\\]/);
  assert.ok(cssConfig, 'Nuxt must declare its global stylesheet list');
  const styles = [...cssConfig[1].matchAll(/['"]~\\/assets\\/css\\/([^'"]+)['"]/g)]
    .map((match) => match[1]);
  const neonIndex = styles.indexOf('neon.css');
  const showcaseIndex = styles.indexOf('home-showcase-hero.css');
  const layoutIndex = styles.indexOf('home-refined-layout.css');
  assert.ok(neonIndex >= 0 && showcaseIndex > neonIndex,
    'Showcase must override the base neon hero before the first paint');
  assert.ok(layoutIndex > showcaseIndex,
    'The final hero geometry must override the showcase defaults from the start');
  assert.equal(styles.filter((name) => name === 'home-showcase-hero.css').length, 1);
  assert.equal(styles.filter((name) => name === 'home-refined-layout.css').length, 1);

  const page = read('app/pages/index.vue');
  assert.doesNotMatch(page, /<style[^>]+home-showcase-hero\\.css/);
  assert.doesNotMatch(page, /<style[^>]+home-refined-layout\\.css/);
  assert.match(page, /<style src="\\.\\.\\/assets\\/css\\/home-product-spotlight\\.css"/);
  assert.match(read('app/assets/css/home-showcase-hero.css'),
    /\\.dz-store \\.dz-showcase-hero\\s*\\{[\\s\\S]*?linear-gradient\\(118deg, #101a2b/);
  assert.match(read('app/assets/css/home-refined-layout.css'),
    /\\.dz-store \\.dz-showcase-hero\\s*\\{[\\s\\S]*?max-width: 1280px/);
});
