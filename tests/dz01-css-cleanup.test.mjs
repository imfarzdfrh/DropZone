import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('catalog content inherits the final shared gap on mobile', () => {
  const css = read('app/assets/css/store.css');
  assert.equal([...css.matchAll(/\.catalog-product-content\s*\{\s*gap:\s*var\(--dz-layout-card-gap,\s*12px\);\s*\}/g)].length, 1);
  assert.doesNotMatch(css, /\.catalog-product-content\s*\{\s*gap:\s*var\(--dz-space-2\)/);
  assert.match(css, /--dz-layout-card-gap:\s*12px;/);
  assert.match(css, /@media \(max-width: 760px\)\s*\{\s*\.dz-store\s*\{[^}]*--dz-layout-card-gap:\s*10px;/);
});

test('setup responsive labels share declarations without expanding media ranges', () => {
  const css = read('app/assets/css/setup.css');
  assert.match(css, /@media \(min-width: 1100px\) and \(max-width: 1350px\), \(min-width: 791px\) and \(max-width: 1099px\), \(max-width: 790px\) \{\s*\.studio-page \.focused-side-label \{ font-size: 10px; \}\s*\.studio-page \.focused-side-value \{ font-size: 12px; \}/);
  assert.match(css, /@media \(min-width: 791px\) and \(max-width: 1099px\), \(max-width: 790px\) \{\s*\.studio-page \.focused-side-spec \+ \.focused-side-spec \{ margin-top: 5px; padding-top: 5px; \}/);
});

test('recovery and verification import shared scoped styles with distinct backgrounds', () => {
  const reset = read('app/pages/reset-password.vue');
  const verify = read('app/pages/verify-email.vue');
  for (const page of [reset, verify]) {
    assert.match(page, /<style scoped src="\.\.\/assets\/css\/auth-result\.css"><\/style>/);
    assert.doesNotMatch(page, /\.auth-result-card\s*\{/);
  }
  assert.match(reset, /background:radial-gradient/);
  assert.match(verify, /\.auth-result \{ background:var\(--color-background\) \}/);
  const css = read('app/assets/css/auth-result.css');
  assert.match(css, /@apply min-h-screen grid place-items-center;/);
  assert.match(css, /width: min\(100%, 460px\)/);
  assert.doesNotMatch(read('nuxt.config.ts'), /auth-result\.css/);
});
