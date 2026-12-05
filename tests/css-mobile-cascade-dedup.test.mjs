import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const count = (source, expression) => [...source.matchAll(expression)].length;

test('370px shop card and cart retain later effective values without earlier shadows', () => {
  const css = read('app/assets/css/main.css');
  assert.equal(count(css, /\.shop-hero-stamp\s*\{\s*width:\s*68px;\s*height:\s*68px;\s*\}/g), 1);
  assert.equal(count(css, /\.shop-hero-stamp strong\s*\{\s*font-size:\s*28px;\s*\}/g), 1);
  assert.equal(count(css, /\.cart-line\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\) 58px;\s*\}/g), 1);
  assert.equal(count(css, /\.cart-thumb\s*\{\s*width:\s*54px;\s*\}/g), 1);
  assert.doesNotMatch(css, /\.shop-hero-stamp\s*\{\s*width:\s*76px;\s*height:\s*76px;\s*\}/);
  assert.doesNotMatch(css, /\.shop-hero-stamp strong\s*\{\s*font-size:\s*29px;\s*\}/);
  assert.doesNotMatch(css, /\.cart-line\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\) 78px 57px;\s*\}/);
  assert.match(css, /\.catalog-grid \.product-art\s*\{\s*height:\s*152px;\s*\}/);
  assert.match(css, /\.quantity-control\s*\{\s*gap:\s*3px;\s*\}/);
});

test('home mobile shortcut icons and logos inherit styling from tablet breakpoint', () => {
  const hero = read('app/assets/css/home-hero.css');
  const layout = hero.indexOf('/* ===== Final homepage layout ===== */');
  assert.ok(layout >= 0);
  const css = hero.slice(layout);
  const tablet = css.indexOf('@media (max-width: 1199px) {');
  const phone = css.indexOf('@media (max-width: 600px) {');
  assert.ok(tablet >= 0 && phone > tablet);
  const logo = /\.dz-store \.dz-home-sidecar-logo\s*\{\s*flex:\s*none;\s*margin:\s*0;\s*\}/g;
  const icon = /\.dz-store \.dz-home-sidecar-item > \.store-icon\s*\{\s*position:\s*static;\s*margin-inline-start:\s*auto;\s*\}/g;
  assert.equal(count(css, logo), 1);
  assert.equal(count(css, icon), 1);
  assert.ok(css.indexOf('  .dz-store .dz-home-sidecar-logo {', tablet) < phone);
  assert.ok(css.indexOf('  .dz-store .dz-home-sidecar-item > .store-icon {', tablet) < phone);
  assert.match(css, /\.dz-store \.dz-home-sidecar\s*\{\s*flex-direction:\s*column;\s*\}/);
  assert.match(css, /\.dz-store \.dz-home-sidecar-copy\s*\{\s*align-items:\s*flex-start;\s*text-align:\s*start;\s*\}/);
});
