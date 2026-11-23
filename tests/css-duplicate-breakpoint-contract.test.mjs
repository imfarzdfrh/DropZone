import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const count = (src, regex) => [...src.matchAll(regex)].length;

test('catalog card art has one 250px desktop baseline and retains narrower overrides', () => {
  const css = read('app/assets/css/main.css');
  assert.equal(count(css, /\.catalog-grid \.product-art\s*\{\s*height:\s*250px;\s*\}/g), 1);
  assert.match(css, /\.catalog-grid \.product-art\s*\{\s*height:\s*178px;\s*\}/);
  assert.match(css, /\.catalog-grid \.product-art\s*\{\s*height:\s*152px;\s*\}/);
});

test('auth mobile brand keeps its default hidden state as a Tailwind utility', () => {
  // The `display: none` baseline is now the `hidden` utility on the element;
  // stylesheets must not re-declare it (that was the old duplicate override).
  const css = read('app/assets/css/main.css');
  assert.doesNotMatch(css, /\.auth-mobile-brand\s*\{\s*display:\s*none;\s*\}/);
  const auth = read('app/components/AuthPage.vue');
  assert.match(auth, /class="auth-mobile-brand hidden"/);
  assert.equal(count(auth, /class="auth-mobile-brand hidden"/g), 1);
});

test('builder stage-mode hiding remains under max 1270px, with smaller screen inheriting it', () => {
  const css = read('app/assets/css/setup-studio.css');
  assert.match(css, /\.studio-stage-mode\s*\{\s*display:\s*inline-flex;/);
  assert.equal(count(css, /\.studio-stage-mode\s*\{\s*display:\s*none;\s*\}/g), 1);
  assert.match(css, /@media \(max-width: 1270px\)\s*\{[\s\S]*?\.studio-stage-mode\s*\{\s*display:\s*none;/);
});

test('builder mobile stage size keeps one final winning clamp rule and its preview offsets', () => {
  const css = read('app/assets/css/setup-stitch.css');
  assert.equal(count(css, /\.studio-page \.focused-product-stage\s*\{\s*height:\s*clamp\(490px,\s*135vw,\s*570px\);\s*min-height:\s*490px;\s*\}/g), 1);
  assert.match(css, /\.studio-page \.focused-product-visual\s*\{\s*inset-block:\s*12px 212px;\s*\}/);
  assert.match(css, /\.studio-page \.focused-product-stage\s*\{\s*height:\s*clamp\(490px,\s*135vw,\s*570px\);\s*min-height:\s*490px;/);
});
