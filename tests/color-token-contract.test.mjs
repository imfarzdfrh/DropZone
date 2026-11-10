import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const tokens = {
  surface: '#191f26',
  background: '#101419',
  foreground: '#f2f0e9',
  muted: '#adb5bf',
  border: '#333d47',
  primary: '#ee9b00',
  'primary-hover': '#e09f3e',
  'primary-foreground': '#171a1e',
};
const getTheme = () => {
  const css = read('app/assets/css/main.css');
  const block = css.match(/@theme\s*\{([\s\S]*?)\}/);
  assert.ok(block, 'Tailwind @theme declaration must exist');
  return block[1];
};
const contrast = (a, b) => {
  const linear = hex => [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
  const luminosity = hex => {
    const [r, g, b] = linear(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [x, y] = [luminosity(a), luminosity(b)].sort((a, b) => b - a);
  return (x + 0.05) / (y + 0.05);
};

test('Tailwind theme owns the previously effective commerce color values', () => {
  const theme = getTheme();
  const store = read('app/assets/css/store.css');
  for (const [key, value] of Object.entries(tokens)) {
    assert.match(theme, new RegExp('--color-' + key + ':\\s*' + value + ';'));
    assert.doesNotMatch(store, new RegExp('--color-' + key + ':'),
      'store.css must not override --color-' + key);
  }
  assert.match(store, /--dz-accent:\s*#efac49/);
  assert.match(store, /--accent:\s*var\(--dz-accent\)/);
});

test('text and action colors retain accessible normal-text contrast', () => {
  for (const [foreground, background] of [
    [tokens.foreground, tokens.surface],
    [tokens.muted, tokens.surface],
    [tokens['primary-foreground'], tokens.primary],
    [tokens['primary-foreground'], tokens['primary-hover']],
  ]) {
    assert.ok(contrast(foreground, background) >= 4.5,
      'Insufficient contrast for ' + foreground + ' on ' + background);
  }
});
