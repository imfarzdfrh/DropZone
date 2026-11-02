import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Shop and Featured navigation state uses mutually exclusive query-aware checks', () => {
  const header = read('app/components/SiteHeader.vue');
  assert.match(header, /isFeaturedNavActive\s*=\s*computed\([\s\S]*?route\.path === '\/shop' && route\.query\.collection === 'featured'/);
  assert.match(header, /isShopNavActive\s*=\s*computed\([\s\S]*?route\.path === '\/shop' && !isFeaturedNavActive\.value/);
  // Explicit false prevents the underlying link component from marking both
  // /shop links current when they share the same pathname but differ in query.
  assert.match(header, /to="\/shop" :aria-current="isShopNavActive \? 'page' : 'false'"/);
  assert.match(header, /to="\/shop\?collection=featured"\s+:aria-current="isFeaturedNavActive \? 'page' : 'false'"/);

  for (const route of [
    { path: '/shop', collection: undefined, expected: 'shop' },
    { path: '/shop', collection: 'featured', expected: 'featured' },
    { path: '/shop', collection: 'new', expected: 'shop' },
    { path: '/cart', collection: 'featured', expected: 'none' },
  ]) {
    const featured = route.path === '/shop' && route.collection === 'featured';
    const shop = route.path === '/shop' && !featured;
    assert.ok(!(shop && featured), 'Only one tab may be active');
    assert.equal(featured ? 'featured' : shop ? 'shop' : 'none', route.expected);
  }
});

test('Only current navigation link has an underline; hover cannot create another', () => {
  const motion = read('app/assets/css/motion.css');
  assert.match(motion, /\.dz-header-nav > nav a\[aria-current='page'\]::after/);
  assert.doesNotMatch(motion, /\.dz-header-nav > nav a:hover::after/);
  assert.match(motion, /\.dz-footer nav a:hover::after/);
});
