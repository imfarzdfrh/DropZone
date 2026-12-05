import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('profile neutral copy uses the central white token without changing other account routes', () => {
  assert.match(read('app/pages/account/profile.vue'), /<AccountShell class="account-profile-page">/);
  const css = read('app/assets/css/account-dashboard.css');
  const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(m =>
    m[1].includes('.account-storefront.account-profile-page .profile-edit-panel .profile-form-footer > span'));
  assert.ok(rule);
  assert.match(rule[2], /color:\s*var\(--color-white\)/);
  for (const selector of ['.account-heading > div > p', '.account-identity-copy span', '.account-sidebar-caption', '.account-sidebar-note p', '.profile-edit-panel .dz-dash-details dt', '.profile-edit-panel .profile-form-footer > span']) {
    assert.ok(rule[1].includes('.account-storefront.account-profile-page ' + selector));
  }
});

test('profile background excludes the warm ambient glow at both page levels', () => {
  const css = read('app/assets/css/account-dashboard.css');
  assert.match(css, /\.account-storefront\.account-profile-page\s*\{\s*background:\s*var\(--color-background\);/);
  const rule = css.match(/\.account-storefront\.account-profile-page \.account-page\s*\{([^}]+)\}/);
  assert.ok(rule);
  assert.doesNotMatch(rule[1], /--color-primary/);
  assert.match(rule[1], /--color-info-shade-75/);
});
