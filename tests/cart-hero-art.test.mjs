import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const imagePath = new URL('../public/images/cart/cart-showcase.webp', import.meta.url);

test('cart hero image exists and both modes use it without promotional text', () => {
  assert.ok(existsSync(imagePath), 'Committed gaming cart image should exist');
  assert.ok(existsSync(new URL('../public/images/cart/cart-showcase.png', import.meta.url)), 'Original fallback must exist');
  const artwork = read('app/components/CartHeroArtwork.vue');
  assert.match(artwork, /const primary = '\/images\/cart\/cart-showcase\.webp'/);
  assert.match(artwork, /const fallback = '\/images\/cart\/cart-showcase\.png'/);
  assert.match(artwork, /@error="recover"/);
  assert.match(artwork, /image\.value\?\.complete && image\.value\.naturalWidth === 0/);
  assert.match(artwork, /else unavailable\.value = true/);

  const demo = read('app/pages/cart.vue');
  const live = read('app/components/commerce/CommerceCart.vue');

  for (const [view, contents] of [['demo', demo], ['live', live]]) {
    assert.match(contents, /<CartHeroArtwork class="dzc(?:x)?-hero-image"\s*\/>/, `${view} cart image`);
    assert.doesNotMatch(contents, /PLAY<br>MORE<br>PAY LESS|بیشتر بازی کن<br>هوشمندانه‌تر خرید کن/);
  }

  assert.doesNotMatch(demo, /dzc-art-copy/);
  assert.doesNotMatch(live, /dzcx-art-stamp|dzcx-hero-status/);
});

test('cart artwork fits in both layouts without the obsolete photo background', () => {
  const demoCss = read('app/assets/css/cart-premium.css');
  const live = read('app/components/commerce/CommerceCart.vue');

  assert.match(demoCss, /\.dzc-page \.dzc-hero-image\s*\{[^}]*object-fit:\s*contain;/s);
  assert.match(live, /\.dzcx \.dzcx-hero-image\s*\{[^}]*object-fit:\s*contain;/s);
  assert.doesNotMatch(demoCss, /url\('\/images\/auth\/gaming-bg\.jpg'\)/);
  assert.doesNotMatch(live, /url\('\/images\/auth\/gaming-bg\.jpg'\)/);
  assert.match(demoCss, /max-height:\s*180px/);
  assert.match(live, /max-height:\s*180px/);
});
