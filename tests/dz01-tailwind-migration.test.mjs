import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('loading skeleton retains exact breakpoints, one-column semantics and reduced motion', () => {
  const css = read('app/components/commerce/CommerceLoadingGrid.vue');
  assert.match(css, /@reference "tailwindcss"/);
  assert.match(css, /@apply grid grid-cols-4 gap-\[20px\]/);
  assert.match(css, /@media\(max-width:1120px\).*@apply grid-cols-3/);
  assert.match(css, /@media\(max-width:720px\)\s*\{\s*\.dz-loading-grid\s*\{\s*@apply grid-cols-2 gap-\[12px\]/);
  assert.match(css, /@media\(max-width:420px\).*grid-template-columns: 1fr/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\).*animation: none/);
});

test('account pages preserve scoped layout, gradients and input direction', () => {
  const forgot = read('app/pages/forgot-password.vue');
  const reset = read('app/pages/reset-password.vue');
  const verify = read('app/pages/verify-email.vue');
  assert.match(forgot, /@apply min-h-screen grid place-items-center py-\[30px\] px-\[16px\]/);
  assert.match(forgot, /background:radial-gradient\(ellipse at 20% 10%/);
  assert.match(reset, /background:radial-gradient\(circle at 15% 0%/);
  for (const page of [forgot, reset]) assert.match(page, /direction:ltr/);
  assert.match(verify, /@apply inline-block py-\[12px\] px-\[18px\]/);
});

test('language switcher keeps scoped selectors and exact mobile/RTL behavior', () => {
  const source = read('app/components/LocaleSwitcher.vue');
  assert.match(source, /@apply relative flex-none;\s*direction: ltr/);
  assert.match(source, /@apply absolute z-\[80\]/);
  assert.match(source, /@media \(max-width: 760px\)/);
  assert.match(source, /inset-inline-end: 0/);
  assert.match(source, /@media \(prefers-reduced-motion: reduce\)/);
});
