import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('header retains only the effective responsive gap rules', () => {
  const css = read('app/assets/css/main.css');
  assert.equal([...css.matchAll(/\.header-actions\s*\{\s*gap:\s*12px;\s*\}/g)].length, 1);
  assert.doesNotMatch(css, /\.header-actions\s*\{\s*gap:\s*10px;\s*\}/);
  assert.match(css, /\.header-actions\s*\{\s*gap:\s*9px;\s*\}/);
  assert.match(css, /\.ui-checkbox\s*\{[^}]*@apply flex-none cursor-pointer;[^}]*accent-color:\s*var\(--accent\)/);
});

test('locale CSS has one shared mobile query and retains reduced-motion handling', () => {
  const css = read('app/assets/css/locale.css');
  assert.equal([...css.matchAll(/@media \(max-width: 760px\)/g)].length, 1);
  assert.match(css, /@media \(max-width: 760px\)\s*\{[\s\S]*?\.dz-auth-locale[\s\S]*?\.dz-logo/);
  // Header geometry belongs to store.css, not locale overrides.
  assert.doesNotMatch(css, /\.dz-header-main\s*\{/);
  assert.match(read('app/assets/css/store.css'), /@media \(max-width: 760px\)[\s\S]*?\.dz-header-main\s*\{[^}]*row-gap:\s*12px/);
  assert.match(css, /@media \(max-width: 520px\)\s*\{\s*html\[dir='rtl'\] \.dz-header-nav > \.dz-mobile-categories/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?animation: none !important/);
});

test('icon map is module-scoped and unknown inherited names fall back to Package', () => {
  const icon = read('app/components/ui/StoreIcon.vue');
  const setup = icon.indexOf('<script setup');
  assert.ok(icon.indexOf('const icons = {') >= 0 && icon.indexOf('const icons = {') < setup);
  assert.match(icon, /Object\.prototype\.hasOwnProperty\.call\(icons, props\.name\)/);
  assert.match(icon, /: Package;/);
  assert.match(icon, /locale\.value === 'fa' \? ChevronLeft : ChevronRight/);
});

test('wishlist mutations share one persistence path without changing the storage key', () => {
  const source = read('app/composables/useCommerceWishlist.ts');
  assert.match(source, /dropzone-commerce-wishlist-v1/);
  assert.equal([...source.matchAll(/localStorage\.setItem\(/g)].length, 1);
  assert.match(source, /function toggleFavorite[\s\S]*?persist\(\)/);
  assert.match(source, /function removeFavorite[\s\S]*?persist\(\)/);
});
