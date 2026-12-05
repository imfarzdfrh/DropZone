import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('shared field glow replaces all animated tracing and duplicate focus outlines', () => {
  const config = read('nuxt.config.ts');
  const css = read('app/assets/css/ui-controls.css');
  const theme = read('app/assets/css/theme.css');
  const focus = css.slice(0, css.indexOf('/* ===== Shared UX and accessibility ===== */'));
  const assets = config.match(/css:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
  assert.ok(assets.lastIndexOf('ui-controls.css') > assets.lastIndexOf('neon.css'));
  assert.match(focus, /@media \(forced-colors: none\)/);
  assert.match(focus, /border-color: transparent !important/);
  assert.match(focus, /outline: none !important/);
  assert.match(focus, /background-color: var\(--dz-active-field-fill\) !important/);
  assert.match(focus, /box-shadow: var\(--dz-active-field-glow\) !important/);
  assert.match(theme, /--dz-field-focus-glow: 0 0 16px color-mix/);
  assert.doesNotMatch(focus, /conic-gradient|animation:|0 0 0 [1-9]px|font-size:|min-height:|padding:/);
  assert.doesNotMatch(css, /dz-field-neon-trace|--dz-field-trace-angle/);
  assert.doesNotMatch(read('app/assets/css/neon.css'), /dz-search-neon-trace|--dz-search-sweep/);
  assert.doesNotMatch(read('app/assets/css/motion.css'), /\.dz-search:focus-within\s*\{/);
});

test('focus keeps keyboard, error, autofill and forced-colors feedback distinct', () => {
  const css = read('app/assets/css/ui-controls.css');
  assert.match(css, /input:not\(\[type='checkbox'\]\):not\(\[type='radio'\]\)/);
  assert.match(css, /:focus-visible\s*\{\s*--dz-active-field-glow: var\(--dz-field-keyboard-glow\)/);
  assert.match(css, /\[aria-invalid='true'\]:focus\s*\{[^}]*--dz-field-danger-glow/);
  assert.match(css, /input:-webkit-autofill\):focus/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
  assert.match(css, /outline: 2px solid Highlight !important/);
  assert.match(css, /:has\(input:focus\)/);
  assert.match(css, /\.auth-page/);
  assert.match(css, /\.dz-chat-compose/);
  assert.match(css, /\.dzadmin-field/);
  assert.doesNotMatch(css, /button:focus/);
});

test('shared controls do not stack focus rings', () => {
  for (const name of ['Input', 'Select', 'Textarea']) {
    assert.doesNotMatch(read('app/components/ui/' + name + '.vue'), /focus-visible:ring-/);
  }
  assert.doesNotMatch(read('app/components/SupportChatWidget.vue'), /\.dz-chat-compose textarea:focus\s*\{/);
  assert.match(read('app/utils/uiFieldClasses.ts'), /border border-border/);
});
