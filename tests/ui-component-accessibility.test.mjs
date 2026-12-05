import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('hover cards respect reduced motion and the shared glass surface tokens', () => {
  const card = read('app/components/ui/Card.vue');
  assert.match(card, /motion-safe:hover:-translate-y-1/);
  assert.match(card, /motion-reduce:transition-none/);
  assert.match(card, /border-color: var\(--dz-panel-border\)/);
  assert.match(card, /\.dz-glass-card-hover:hover\s*\{\s*box-shadow: var\(--dz-panel-hover-shadow\)/);
  assert.match(card, /'dz-glass-card-hover motion-safe:hover:-translate-y-1': hover/);
  assert.match(card, /rounded-\[var\(--dz-radius\)\]/);
  assert.doesNotMatch(card, /(?<!motion-safe:)hover:-translate-y-1/);
});

test('required label spacing adapts to both RTL and LTR reading direction', () => {
  const label = read('app/components/ui/Label.vue');
  assert.match(label, /class="ms-1 text-danger"/);
  assert.doesNotMatch(label, /class="ml-1 text-danger"/);
  assert.match(label, /:for="inputId \|\| undefined"/);
  assert.match(label, /aria-hidden="true"/);
});

test('drawer close action uses the current locale and translated drawer title', () => {
  const drawer = read('app/components/ui/Drawer.vue');
  assert.match(drawer, /const \{ t, locale \} = useLocale\(\)/);
  assert.match(drawer, /locale\.value === 'fa'/);
  assert.match(drawer, /بستن/);
  assert.match(drawer, /Close/);
  assert.match(drawer, /t\(props\.title\)/);
  assert.match(drawer, /:aria-label="closeLabel"/);
  assert.doesNotMatch(drawer, /aria-label="Close categories"/);
  assert.match(drawer, /@cancel\.prevent="emit\('close'\)"/);
  assert.match(drawer, /:aria-labelledby="titleId"/);
});
