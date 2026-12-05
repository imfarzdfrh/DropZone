import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');
const theme = read('app/assets/css/theme.css');
const tokens = Object.fromEntries([...theme.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(m => [m[1], m[2]]));
const defined = new Set([...theme.matchAll(/--color-([\w-]+):/g)].map(m => m[1]));
const contrast = (a, b) => {
  const luminosity = hex => [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [luminosity(a), luminosity(b)].sort((a, b) => b - a);
  return (x + 0.05) / (y + 0.05);
};

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}
const directColor = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])|\b(?:rgba?|hsla?)\(\s*\d/gi;
const stripComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '');

test('one central theme declares a small editable palette and semantic aliases', () => {
  assert.match(read('app/assets/css/main.css'), /@import '\.\/theme\.css';/);
  assert.match(theme, /@theme static\s*\{/);
  assert.equal(Object.keys(tokens).length, 14);
  for (const key of ['background', 'surface', 'raised', 'border', 'foreground', 'muted', 'primary', 'primary-hover', 'primary-foreground', 'success', 'danger', 'info', 'white', 'black']) {
    assert.ok(tokens[key], 'Missing base token: ' + key);
  }
  for (const [legacy, semantic] of Object.entries({ bg:'background', surface:'surface', raised:'raised', border:'border', text:'foreground', muted:'muted', accent:'primary' })) {
    assert.ok(read('app/assets/css/store.css').includes('--dz-' + legacy + ': var(--color-' + semantic + ');'));
  }
  assert.match(theme, /--color-primary-text:\s*var\(--color-primary-hover\)/);
  assert.match(theme, /--color-danger-hover:\s*color-mix\(/);
  assert.match(theme, /--color-warning:\s*var\(--color-primary\)/);
});

test('app CSS and Vue templates/styles contain no direct HEX or numeric RGB/HSL colors', () => {
  const app = join(root, 'app');
  const files = walk(app).filter(path => /\.(css|vue)$/.test(path) && path !== join(app, 'assets/css/theme.css'));
  files.push(join(app, 'data/setup/parts.ts'));
  for (const path of files) {
    const source = stripComments(readFileSync(path, 'utf8')).replace(/<!--[\s\S]*?-->/g, '');
    assert.equal([...source.matchAll(directColor)].length, 0, path + ' must use the central theme');
    for (const match of source.matchAll(/var\(--color-([\w-]+)/g)) {
      assert.ok(defined.has(match[1]), path + ': undefined color token ' + match[1]);
    }
    assert.doesNotMatch(source, /--color-[\w-]+\s*:/, path + ' must not declare another palette');
  }
});

test('text and action colors retain accessible normal-text contrast', () => {
  for (const [foreground, background] of [
    [tokens.foreground, tokens.surface],
    [tokens.muted, tokens.surface],
    [tokens.foreground, tokens.background],
    [tokens['primary-foreground'], tokens.primary],
    [tokens['primary-foreground'], tokens['primary-hover']],
    [tokens['primary-hover'], tokens.background],
    [tokens['primary-hover'], tokens.surface],
    [tokens['primary-hover'], tokens.raised],
  ]) {
    assert.ok(contrast(foreground, background) >= 4.5,
      'Insufficient contrast for ' + foreground + ' on ' + background);
  }
});

test('social hover colors use independent brand tokens from the central theme', () => {
  const footer = read('app/components/SiteFooter.vue');
  const gradients = new Set();
  for (const brand of ['instagram', 'telegram', 'youtube', 'discord', 'twitch']) {
    const gradient = theme.match(new RegExp('--brand-' + brand + '-gradient:\\s*([^;]+);'));
    const glow = theme.match(new RegExp('--brand-' + brand + '-glow:\\s*([^;]+);'));
    assert.ok(gradient && glow, brand + ' must have centralized brand colors');
    assert.doesNotMatch(gradient[1] + glow[1], /var\(--color-primary/);
    gradients.add(gradient[1]);
    assert.match(footer, new RegExp('\\.dz-social-link--' + brand + '\\s*\\{\\s*--dz-social-brand: var\\(--brand-' + brand + '-gradient\\);\\s*--dz-social-glow: var\\(--brand-' + brand + '-glow\\);'));
  }
  assert.equal(gradients.size, 5);
  assert.match(footer, /\.dz-social-link:hover::before,\s*\.dz-social-link:focus-visible::before\s*\{[^}]*opacity:\s*1/);
});
