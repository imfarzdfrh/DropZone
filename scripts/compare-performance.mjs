/**
 * Print headless Playwright profile differences without making claims about
 * end-user FPS. Run on metrics JSON created by scripts/profile-performance.mjs.
 *
 * node scripts/compare-performance.mjs baseline/metrics.json after/metrics.json
 */
import { readFileSync } from 'node:fs';

const [beforePath, afterPath] = process.argv.slice(2);
if (!beforePath || !afterPath) {
  console.error('Usage: node scripts/compare-performance.mjs BEFORE.json AFTER.json');
  process.exit(2);
}

const before = JSON.parse(readFileSync(beforePath, 'utf8'));
const after = JSON.parse(readFileSync(afterPath, 'utf8'));
const key = (item) => `${item.viewport}/${item.locale}/${item.route}`;
const previous = new Map(before.results.map((item) => [key(item), item]));
const print = (value, suffix = '') =>
  typeof value === 'number' && Number.isFinite(value) ? `${value.toFixed(1)}${suffix}` : 'n/a';
const percent = (oldValue, nextValue) =>
  typeof oldValue === 'number' && oldValue > 0 && typeof nextValue === 'number'
    ? `${((nextValue - oldValue) / oldValue * 100).toFixed(1)}%`
    : 'n/a';

console.log('Headless diagnostic comparison (same runner); negative deltas usually mean lower cost.');
console.log('Browser before:', before.browser, ' | after:', after.browser);
console.log('WARNING: one captured run is not a statistically reliable FPS or user Core Web Vital improvement.');
for (const result of after.results) {
  const old = previous.get(key(result));
  if (!old || old.error || result.error) {
    console.log(key(result), 'missing or failed capture:', old?.error, result.error);
    continue;
  }
  console.log(
    `${key(result)}\n` +
    `  scroll p95: ${print(old.scroll?.p95FrameMs, 'ms')} → ${print(result.scroll?.p95FrameMs, 'ms')} (${percent(old.scroll?.p95FrameMs, result.scroll?.p95FrameMs)})\n` +
    `  frames >33ms: ${old.scroll?.framesOver33ms} → ${result.scroll?.framesOver33ms}\n` +
    `  transferSize reported: ${print(old.transferBytesReported / 1024, ' KB')} → ${print(result.transferBytesReported / 1024, ' KB')}\n` +
    `  CSS transfer (reported): ${print(old.cssTransferBytesReported / 1024, ' KB')} → ${print(result.cssTransferBytesReported / 1024, ' KB')}\n` +
    `  JS transfer (reported): ${print(old.jsTransferBytesReported / 1024, ' KB')} → ${print(result.jsTransferBytesReported / 1024, ' KB')}\n` +
    `  Image transfer (reported): ${print(old.imageTransferBytesReported / 1024, ' KB')} → ${print(result.imageTransferBytesReported / 1024, ' KB')}\n` +
    `  Font transfer (reported): ${print(old.fontTransferBytesReported / 1024, ' KB')} → ${print(result.fontTransferBytesReported / 1024, ' KB')}\n` +
    `  LCP: ${print(old.lcpMs, 'ms')} → ${print(result.lcpMs, 'ms')}\n` +
    `  CLS: ${print(old.cls)} → ${print(result.cls)}`,
  );
}
