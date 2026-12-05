import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('single selects share a themed native picker and logical chevron spacing', () => {
  const css = read('app/assets/css/ui-controls.css');
  const design = css.slice(css.indexOf('/* Shared single-select design'));
  assert.match(design, /@media \(forced-colors: none\)/);
  assert.match(design, /--dz-select-inset: 14px/);
  assert.match(design, /padding-inline: var\(--dz-select-inset\)/);
  assert.match(design, /:not\(\[multiple\]\)/);
  assert.match(design, /@supports \(appearance: base-select\) and selector\(select::picker\(select\)\)/);
  assert.match(design, /::picker\(select\)\s*\{[^}]*box-shadow: var\(--dz-panel-hover-shadow\)/);
  assert.match(design, /option:checked\s*\{[^}]*background: var\(--dz-select-option-selected\)/);
  assert.match(design, /option::checkmark/);
  assert.match(design, /:dir\(rtl\)\s*\{[^}]*left 14px center/);
  assert.match(design, /right 14px center/);
  assert.match(design, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(design, /:focus\s*\{[^}]*border-color:/);
  assert.match(design, /background-image: var\(--dz-select-chevron\) !important/);
  assert.match(css, /\[aria-invalid='true'\]:focus\s*\{[^}]*--dz-field-danger-glow/);
});

test('native label and model bindings stay intact in shared and live catalog selects', () => {
  assert.match(read('app/components/ui/Select.vue'), /<select[\s\S]*?@change="handleChange"/);
  const catalog = read('app/components/commerce/CommerceCatalog.vue');
  for (const [id, model] of [['live-category', 'categoryModel'], ['live-brand', 'brandModel']]) {
    assert.ok(catalog.includes('for="' + id + '"'));
    assert.ok(catalog.includes('<select id="' + id + '" v-model="' + model + '"'));
  }
});
