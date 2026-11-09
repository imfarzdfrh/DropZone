import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

test('product-specific CSS is not bundled as a global Nuxt style', () => {
  const config = read('nuxt.config.ts');
  const start = config.indexOf('css: [');
  assert.notEqual(start, -1);
  const end = config.indexOf(']', start);
  assert.ok(end > start);
  assert.doesNotMatch(config.slice(start, end), /product-detail\.css/);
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
