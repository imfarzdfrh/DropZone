import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('scroll reveal remains progressive and supports current commerce surfaces', () => {
  const plugin = read('app/plugins/motion.client.ts');
  const css = read('app/assets/css/motion.css');
  for (const selector of ['.dz-live-grid > .dz-live-card', '.dz-product-spotlight', '.dz-pdp-panel', '.dz-dash-panel', '.dz-live-cart-line']) assert.ok(plugin.includes(selector));
  assert.match(plugin, /new IntersectionObserver/);
  assert.match(plugin, /reveal\.unobserve\(element\)/);
  assert.match(plugin, /reducedMotion\(\) \|\| element\.contains\(document\.activeElement\)/);
  assert.match(css, /--dz-reveal-duration: 720ms/);
  assert.match(css, /--dz-reveal-duration: 520ms/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(css, /\.dz-reveal-pending\s*\{/);
});

test('wheel easing is bounded, interruptible, and leaves nested scroll and zoom native', () => {
  const wheel = read('app/utils/smoothWheel.ts');
  for (const guard of ['event.ctrlKey', 'event.deltaX !== 0', 'hasLocalScroll(event)', 'reducedMotion()', 'finePointer.matches', 'event.cancelable']) assert.ok(wheel.includes(guard));
  assert.match(wheel, /requestAnimationFrame\(step\)/);
  assert.match(wheel, /cancelAnimationFrame\(frame\)/);
  assert.match(wheel, /behavior: 'instant'/);
  assert.match(wheel, /document\.documentElement\.scrollHeight - document\.documentElement\.clientHeight/);
  assert.match(read('app/plugins/motion.client.ts'), /nuxtApp\.hook\('page:start', stopWheel\)/);
});
