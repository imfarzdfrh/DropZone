import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Button owns the five semantic variants and four sizes', () => {
  const button = read('app/components/ui/Button.vue');
  assert.match(button, /type ButtonVariant = 'primary' \| 'secondary' \| 'outline' \| 'ghost' \| 'danger'/);
  assert.match(button, /type ButtonSize = 'sm' \| 'md' \| 'lg' \| 'icon'/);
  assert.match(button, /:data-variant="variant"/);
  assert.match(button, /:data-size="size"/);
  assert.match(button, /rounded-\[var\(--dz-radius\)\]/);
  assert.match(button, /props\.disabled \|\| props\.loading/);
  assert.match(button, /prefers-reduced-motion: reduce/);
});

test('common actions delegate to Button while preserving their event and route contracts', () => {
  const targets = [
    ['app/components/HomeProductSpotlight.vue', /<Button[^>]*class="dz-spotlight-primary"/],
    ['app/components/AddToCartMotionButton.vue', /<Button[\s\S]*?:feedback="pending \|\| phase !== 'idle'"/],
    ['app/pages/cart.vue', /<Button[\s\S]*?class="dzc-checkout" block/],
    ['app/pages/setup-builder.vue', /<Button[^>]*class="studio-save-btn"/],
    ['app/components/setup/SetupSummaryHeading.vue', /<Button[^>]*class="studio-clear-accept"[^>]*variant="danger"/],
    ['app/pages/admin/login.vue', /<Button[^>]*variant="primary"[^>]*type="submit"/],
    ['app/pages/forgot-password.vue', /<Button[^>]*type="submit"/],
    ['app/pages/reset-password.vue', /<Button[^>]*type="submit"/],
    ['app/components/commerce/CommerceCheckoutFlow.vue', /<Button[^>]*class="dz-checkout-flow-submit"/],
  ];
  for (const [path, contract] of targets) assert.match(read(path), contract, path);
});

test('legacy action color rules do not override the shared button', () => {
  assert.doesNotMatch(read('app/assets/css/neon.css'), /\.storefront \.ui-button\.bg-primary/);
  assert.doesNotMatch(read('app/assets/css/home-hero.css'), /\.dz-showcase-actions \.ui-button:first-child\s*\{/);
  assert.doesNotMatch(read('app/assets/css/dropzone-admin.css'), /\.dzadmin-button\.primary\s*\{/);
  assert.doesNotMatch(read('app/assets/css/cart-premium.css'), /\.dzc-checkout\.ui-button\s*\{/);
});
