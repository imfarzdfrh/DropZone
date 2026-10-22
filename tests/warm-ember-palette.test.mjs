import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = (name) => readFileSync(new URL(`../app/assets/css/${name}`, import.meta.url), 'utf8');

test('Warm Ember brand palette is centralized', () => {
  const main = css('main.css');
  for (const [token, hex] of Object.entries({
    orange: '#FF7A1A', amber: '#FFBC66', copper: '#C85C3D',
    burgundy: '#47272E', charcoal: '#171519', ivory: '#FFF1DE',
    taupe: '#B69A8A',
  })) {
    assert.ok(main.includes(`--brand-${token}: ${hex};`), `Missing ${token} token`);
  }
});

test('storefront and studio both consume Warm Ember tokens', () => {
  assert.match(css('store.css'), /--dz-accent:\s*var\(--brand-orange\)/);
  assert.match(css('setup-studio.css'), /--studio-bg:\s*var\(--brand-charcoal\)/);
  assert.match(css('dropzone-admin.css'), /--da-accent:\s*var\(--brand-orange\)/);
});

test('new setup builder lighting defaults to Ember and preserves RGB choices', () => {
  const builder = readFileSync(new URL('../app/pages/setup-builder.vue', import.meta.url), 'utf8');
  assert.match(builder, /const lightPreset = ref<LightPreset>\('ember'\)/);
  assert.match(builder, /id: 'violet'/);
  assert.match(builder, /id: 'cyan'/);
});
