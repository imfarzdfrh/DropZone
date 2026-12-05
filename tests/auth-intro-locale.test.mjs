import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('auth headings and introductory copy use exact Persian dictionary keys', () => {
  const component = read('app/components/AuthPage.vue');
  const translations = read('app/i18n/fa.ts');
  for (const key of ['Your loadout is waiting. Sign in to pick up where you left off.', 'Keep your games, gear and saved picks in one place. It only takes a minute.', 'Create your account.']) {
    assert.ok(component.includes("t('" + key + "')"), key);
    assert.ok(translations.includes('"' + key + '":'), key);
  }
});
