import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('neon form focus is registered globally after legacy focus styles', () => {
  const config = read('nuxt.config.ts');
  const css = read('app/assets/css/focus-fields.css');
  const assets = config.match(/css:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
  assert.match(assets, /focus-fields\.css/);
  assert.ok(assets.lastIndexOf('focus-fields.css') > assets.lastIndexOf('neon.css'));
  assert.match(css, /@property --dz-field-trace-angle/);
  assert.match(css, /conic-gradient\(/);
  assert.match(css, /@keyframes dz-field-neon-trace/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
});

test('only inputs/select/textarea receive the tracing rail; search retains its own', () => {
  const css = read('app/assets/css/focus-fields.css');
  assert.match(css, /:not\(\s*\.dz-search input,/);
  assert.match(css, /input:not\(\[type='checkbox'\]\)/);
  assert.match(css, /aria-invalid='true'/);
  assert.match(css, /\.auth-page/);
  assert.match(css, /\.dz-chat-compose/);
  assert.match(css, /\.dzadmin-field/);
  assert.doesNotMatch(css, /button:focus/);
});

test('UI fields and support composer no longer stack focus rings', () => {
  for (const name of ['Input', 'Select', 'Textarea']) {
    const src = read(`app/components/ui/${name}.vue`);
    assert.doesNotMatch(src, /focus-visible:ring-/);
  }
  const chat = read('app/components/SupportChatWidget.vue');
  assert.doesNotMatch(chat, /\.dz-chat-panel :is\(button, a, textarea\):focus-visible/);
  assert.doesNotMatch(chat, /\.dz-chat-compose textarea:focus\s*\{/);
  const neon = read('app/assets/css/neon.css');
  assert.doesNotMatch(neon, /\.storefront :is\(a, button, input, select, textarea\):focus-visible/);
});
