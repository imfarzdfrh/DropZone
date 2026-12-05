import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('glass surfaces share palette-derived fill, edge and subtle shadows', () => {
  const theme = read('app/assets/css/theme.css');
  for (const token of ['fill', 'background', 'border', 'shadow', 'hover-shadow']) {
    assert.match(theme, new RegExp('--dz-panel-' + token + ':'));
  }
  assert.match(theme, /--dz-panel-background: linear-gradient/);
  assert.match(theme, /--dz-panel-fill: color-mix\(in srgb, var\(--color-surface\)/);
  assert.match(theme, /--dz-panel-shadow: 0 5px 16px/);
  const card = read('app/components/ui/Card.vue');
  assert.match(card, /background: var\(--dz-panel-background\)/);
  assert.match(card, /border-color: var\(--dz-panel-border\)/);
  assert.match(card, /box-shadow: var\(--dz-panel-shadow\)/);
  assert.match(card, /'dz-glass-card-hover motion-safe:hover:-translate-y-1': hover/);
  assert.doesNotMatch(card, /backdrop-filter/);
});

test('legacy and live panels consume the same surface tokens', () => {
  const targets = [
    ['app/assets/css/store.css', '.catalog-product'],
    ['app/assets/css/live-catalog.css', '.dz-live-card'],
    ['app/assets/css/account-dashboard.css', '.dz-dash-card'],
    ['app/assets/css/product-detail.css', '.dz-pdp-panel'],
    ['app/assets/css/setup.css', '.studio-library'],
    ['app/assets/css/dropzone-admin.css', '.dzadmin-card'],
    ['app/assets/css/cart-premium.css', '.dzc-page .dzc-wallet'],
    ['app/components/commerce/CommerceCart.vue', '.dzcx .dzcx-wallet'],
    ['app/components/commerce/CommerceCheckoutFlow.vue', '.dz-checkout-flow-card'],
    ['app/pages/checkout.vue', '.dz-checkout-panel'],
    ['app/pages/support.vue', '.dz-support-page .support-contact'],
  ];
  for (const [path, selector] of targets) {
    const css = read(path);
    assert.ok([...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].some(match =>
      match[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').some(s => s.trim() === selector)
      && match[2].includes('var(--dz-panel-background)')
      && match[2].includes('var(--dz-panel-border)')
      && match[2].includes('var(--dz-panel-shadow)')), path + ': ' + selector);
  }
});
