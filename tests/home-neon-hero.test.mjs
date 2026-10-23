import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('only hero is replaced; existing homepage showcases stay present', () => {
  const home = read('app/pages/index.vue');
  assert.match(home, /<HomeNeonHero :digital-to="demoShop\(\{ category: 'digital' \}\)"\s*\/>/);
  assert.doesNotMatch(home, /<section class="dz-hero">/);
  for (const section of [
    'dz-service-strip',
    'dz-category-tiles',
    'CommerceHotDeals',
    'HomeHotDeals',
    'CommerceHome',
    'dz-digital-banner',
    'home-products',
    'SiteFooter',
  ]) {
    assert.ok(home.includes(section), 'Homepage section removed: ' + section);
  }
});

test('neon hero includes real bilingual text, links and accessible artwork', () => {
  const vue = read('app/components/HomeNeonHero.vue');
  assert.match(vue, /aria-labelledby="dz-neo-title"/);
  assert.match(vue, /<h1 id="dz-neo-title"/);
  assert.match(vue, /:dir="direction"/);
  assert.match(vue, /'Your game'/);
  assert.match(vue, /'Your rules'/);
  assert.match(vue, /'Your setup'/);
  assert.match(vue, /<NuxtLink to="\/shop"/);
  assert.match(vue, /:to="digitalTo"/);
  assert.match(vue, /@error="useFallbackArtwork"/);
  assert.match(vue, /fetchpriority="high"/);
  for (const hud of ['dz-neo-divider', 'dz-neo-hud-wheel', 'dz-neo-panel-grid', 'dz-neo-hud-tracks']) {
    assert.ok(vue.includes(hud), `Missing neon visual layer: ${hud}`);
  }
  assert.match(vue, /class="dz-neo-scene"/);
  const fa = read('app/i18n/fa.ts');
  assert.match(fa, /"NEXT LEVEL OF EXCITEMENT": "مرحله بعدی از هیجان شروع می‌شود"/);
});

test('neon styles are isolated from old hero and respect responsive motion settings', () => {
  const config = read('nuxt.config.ts');
  const css = read('app/assets/css/home-neon-hero.css');
  assert.match(config, /home-neon-hero\.css/);
  assert.match(css, /\.storefront \.dz-neo-hero/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
  assert.match(css, /\[dir='ltr'\]/);
  assert.match(css, /focus-visible/);
  assert.match(css, /57\.5fr/);
  assert.match(css, /dz-neo-wheel-spin/);
  assert.match(css, /\.storefront \.dz-neo-hud-wheel/);
  assert.match(css, /\.storefront \.dz-neo-divider/);
  assert.match(css, /\.storefront \.dz-neo-actions a/);
  assert.doesNotMatch(css, /\.storefront \.dz-hero\s*\{/);
});
