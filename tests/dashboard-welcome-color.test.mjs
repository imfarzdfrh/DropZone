import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('account welcome card uses cool theme colors without the warm primary glow', () => {
  const css = readFileSync(new URL('../app/assets/css/account-dashboard.css', import.meta.url), 'utf8');
  const rule = css.match(/\.dz-dash-welcome\s*\{([^}]+)\}/);
  assert.ok(rule);
  const background = rule[1].match(/background:\s*([^;]+);/);
  assert.ok(background);
  assert.doesNotMatch(background[1], /--color-primary/);
  assert.match(background[1], /--color-info/);
  assert.match(background[1], /--color-surface/);
});
