import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('auth artwork uses a balanced two-part gaming headline with locale display fonts', () => {
  const component = read('app/components/AuthPage.vue');
  const locale = read('app/assets/css/locale.css');
  assert.match(component, /class="auth-gaming-line">\{\{ t\('Make every'\) \}\} \{\{ t\('match'\) \}\}/);
  assert.match(component, /class="auth-gaming-accent">\{\{ t\('yours\.'\) \}\}/);
  assert.match(component, /font-weight: 850/);
  assert.match(component, /font-family: var\(--dz-font-persian\)/);
  assert.match(component, /font-family: var\(--font-display\)/);
  assert.match(locale, /--dz-font-persian: 'Vazirmatn Variable'/);
  assert.match(component, /container-type: inline-size/);
  assert.match(component, /text-wrap: balance/);
  assert.match(component, /@media \(max-width: 650px\)[\s\S]*?auth-gaming-caption \{ display: none; \}/);
});
