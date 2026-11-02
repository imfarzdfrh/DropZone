import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('sidebar no longer includes support panel', () => {
  const layout = read('app/components/StoreLayout.vue');
  const styles = read('app/assets/css/store.css');
  assert.doesNotMatch(layout, /sidebar-help|Visit our help centre/);
  assert.doesNotMatch(styles, /\.sidebar-help/);
  assert.match(layout, /<CategoryNavigation\s*\/>/);
});

test('support chat launcher is mounted on public pages, except admin, authentication, support, checkout, account and immersive setup', () => {
  const app = read('app/app.vue');
  assert.match(app, /<SupportChatWidget v-if="showSupportChat"\s*\/>/);
  assert.match(app, /route\.path\.startsWith\('\/admin'\)/);
  assert.match(app, /route\.path\.startsWith\('\/account'\)/);
  for (const route of ['/login', '/signup', '/support', '/checkout', '/setup-builder']) {
    assert.ok(app.includes(`'${route}'`), `Support launcher should be hidden on ${route}`);
  }
});

test('chat widget supports accessible controls and truthful email fallback', () => {
  const widget = read('app/components/SupportChatWidget.vue');
  assert.match(widget, /role="dialog"/);
  assert.match(widget, /:aria-expanded="isOpen"/);
  assert.match(widget, /@keydown\.esc\.stop\.prevent="closePanel"/);
  assert.match(widget, /mailto:\$\{supportEmail\.value\}/);
  assert.match(widget, /supportAvailable/);
  assert.doesNotMatch(widget, /mailto:support@dropzone\.gg/);
  const support = read('app/pages/support.vue');
  assert.match(support, /supportAvailable/);
  assert.doesNotMatch(support, /mailto:support@dropzone\.gg/);
  const config = read('nuxt.config.ts');
  assert.match(config, /supportEmail: ''/);
  assert.match(widget, /Your message is only sent after you confirm it in your email app/);
  assert.match(widget, /prefers-reduced-motion/);
  assert.match(widget, /inset-inline-end/);
  assert.doesNotMatch(widget, /WebSocket|fakeAgentReply|operatorOnline/);
});

test('support chat translations cover the main interface', () => {
  const translations = read('app/i18n/fa.ts');
  for (const phrase of ['Chat with support', 'Close support chat', 'Email-based support', 'Open email', 'Order status']) {
    assert.ok(translations.includes(JSON.stringify(phrase) + ':'), phrase);
  }
});


test('compact neon robot launcher keeps touch accessibility and email fallback', () => {
  const widget = read('app/components/SupportChatWidget.vue');
  assert.doesNotMatch(widget, /MessageCircleMore/);
  assert.match(widget, /class="dz-chat-robot"/);
  assert.match(widget, /dz-chat-robot-(face|ear|eye|mic)/);
  assert.match(widget, /@keyframes dz-chat-soft-glow/);
  assert.match(widget, /backdrop-filter:\s*blur\(14px\)/);
  assert.match(widget, /\.dz-chat-launcher\s*\{[^}]*width: 46px;[^}]*height: 46px;/s);
  assert.match(widget, /@media \(max-width: 640px\)\s*\{[\s\S]*?\.dz-chat-launcher\s*\{[^}]*width: 46px;[^}]*height: 46px;/);
  assert.match(widget, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(widget, /linear-gradient\(145deg, #f5b85f, #e89735\)/);
  assert.match(widget, /@click="togglePanel"/);
});
