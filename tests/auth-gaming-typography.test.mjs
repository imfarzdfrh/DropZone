import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('auth artwork typography cannot leak into the global document or resize its layout', () => {
  const component = read('app/components/AuthPage.vue');
  const css = component.slice(component.indexOf('/* Artwork copy only.'));
  assert.match(component, /<style scoped>/);
  assert.match(component, /<div class="auth-visual-copy">/);
  assert.match(css, /\.auth-visual \.auth-visual-copy > p\s*\{/);
  assert.match(css, /font-family: var\(--font-display\)/);
  assert.match(css, /font-weight: 700/);
  assert.doesNotMatch(css, /:global|font-size:|line-height:|container-type:|display:|padding:|margin:|min-height:|cqi\b/);
  assert.doesNotMatch(component, /auth-gaming-copy|auth-gaming-headline|container-type: inline-size/);
  const locale = read('app/assets/css/locale.css');
  assert.match(locale, /--font-display: var\(--dz-font-persian\)/);
});
