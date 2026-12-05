/**
 * Repeatable production-browser performance capture for DROPZONE.
 *
 * Start a production server: npm run build && npm run preview -- --port 3020
 * Then: node scripts/profile-performance.mjs http://127.0.0.1:3020 .perf-results/after
 *
 * Compare baseline/after on the SAME machine with the SAME Chrome build,
 * CPU/GPU settings, database and catalog data. These headless estimates are
 * diagnostics, not guaranteed end-user FPS or Core Web Vitals.
 */
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const origin = (process.argv[2] || 'http://127.0.0.1:3020').replace(/\/$/, '');
const output = resolve(process.argv[3] || '.perf-results/current');
const routes = [
  { id: 'home', path: '/' },
  { id: 'shop', path: '/shop' },
  { id: 'builder', path: '/setup-builder' },
  { id: 'cart', path: '/cart' },
];
const viewports = [
  { id: 'desktop', width: 1440, height: 900 },
  { id: 'mobile', width: 390, height: 844 },
];

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
  args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
});
const results = [];

try {
  await mkdir(output, { recursive: true });
  for (const viewport of viewports) {
    for (const locale of ['en', 'fa']) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        reducedMotion: 'no-preference',
      });
      await context.addCookies([{
        name: 'dropzone-locale',
        value: locale,
        url: origin,
        sameSite: 'Lax',
      }]);
      try {
        for (const route of routes) {
          const page = await context.newPage();
          const errors = [];
          const failedRequests = [];
          page.on('pageerror', (error) => errors.push(error.message));
          page.on('requestfailed', (request) => failedRequests.push(
            `${request.method()} ${request.url()} — ${request.failure()?.errorText || 'failed'}`,
          ));
          await page.addInitScript(() => {
            window.__dzPerf = { lcp: null, cls: 0, longTasks: [] };
            if (typeof PerformanceObserver === 'undefined') return;
            try {
              new PerformanceObserver((list) => {
                for (const item of list.getEntries()) window.__dzPerf.lcp = item.startTime;
              }).observe({ type: 'largest-contentful-paint', buffered: true });
            } catch { /* unsupported browser entry */ }
            try {
              new PerformanceObserver((list) => {
                for (const item of list.getEntries()) {
                  if (!item.hadRecentInput) window.__dzPerf.cls += item.value;
                }
              }).observe({ type: 'layout-shift', buffered: true });
            } catch { /* unsupported browser entry */ }
            try {
              new PerformanceObserver((list) => {
                for (const item of list.getEntries()) window.__dzPerf.longTasks.push(item.duration);
              }).observe({ type: 'longtask', buffered: true });
            } catch { /* unsupported browser entry */ }
          });
          const stamp = `${viewport.id}-${locale}-${route.id}`;
          try {
            const response = await page.goto(origin + route.path, {
              waitUntil: 'load',
              timeout: 30000,
            });
            await page.evaluate(async () => {
              if (document.fonts?.ready) await document.fonts.ready;
            });
            await page.waitForTimeout(400);
            // Playwright freezes infinite animations for stable visual review.
            await page.screenshot({
              path: resolve(output, `${stamp}.png`),
              fullPage: true,
              animations: 'disabled',
            });

            // Explicit scroll workload. Delays are measured within the page's
            // requestAnimationFrame loop rather than round-trip Playwright calls.
            const scroll = await page.evaluate(() => new Promise((done) => {
              window.scrollTo(0, 0);
              const samples = [];
              let previous = 0;
              let started = 0;
              const step = (now) => {
                if (!started) started = now;
                if (previous) samples.push(now - previous);
                previous = now;
                if (now - started < 1800) {
                  window.scrollBy(0, 18);
                  requestAnimationFrame(step);
                } else {
                  samples.sort((a, b) => a - b);
                  const sum = samples.reduce((a, b) => a + b, 0);
                  done({
                    frames: samples.length,
                    avgFrameMs: samples.length ? sum / samples.length : null,
                    p95FrameMs: samples.length
                      ? samples[Math.floor((samples.length - 1) * 0.95)] : null,
                    framesOver33ms: samples.filter((ms) => ms > 33).length,
                  });
                }
              };
              requestAnimationFrame(step);
            }));
            const info = await page.evaluate(() => {
              const navigation = performance.getEntriesByType('navigation')[0];
              const resources = performance.getEntriesByType('resource');
              const metrics = window.__dzPerf;
              return {
                navigationMs: navigation ? {
                  domContentLoaded: navigation.domContentLoadedEventEnd,
                  load: navigation.loadEventEnd,
                  response: navigation.responseEnd,
                } : null,
                lcpMs: metrics.lcp,
                cls: metrics.cls,
                longTaskCount: metrics.longTasks.length,
                longTaskTotalMs: metrics.longTasks.reduce((a, b) => a + b, 0),
                resources: resources.length,
                transferBytesReported: resources.reduce((a, b) => a + b.transferSize, 0),
                // transferSize may be zero for cross-origin or cached resources.
                jsRequests: resources.filter((x) => /\.m?js(?:\?|$)/.test(x.name)).length,
                cssRequests: resources.filter((x) => /\.css(?:\?|$)/.test(x.name)).length,
                jsTransferBytesReported: resources.filter((x) => /\.m?js(?:\?|$)/.test(x.name)).reduce((sum, x) => sum + x.transferSize, 0),
                cssTransferBytesReported: resources.filter((x) => /\.css(?:\?|$)/.test(x.name)).reduce((sum, x) => sum + x.transferSize, 0),
                imageTransferBytesReported: resources.filter((x) => x.initiatorType === 'img' || /\.(?:png|jpe?g|webp|avif|gif|svg|ico)(?:[?#]|$)/i.test(x.name)).reduce((sum, x) => sum + x.transferSize, 0),
                fontTransferBytesReported: resources.filter((x) => /\.(?:woff2?|ttf|otf)(?:[?#]|$)/i.test(x.name)).reduce((sum, x) => sum + x.transferSize, 0),
                pageHeight: document.documentElement.scrollHeight,
                pageWidth: document.documentElement.scrollWidth,
                viewportWidth: window.innerWidth,
              };
            });
            const record = {
              route: route.path,
              viewport: viewport.id,
              locale,
              httpStatus: response?.status() ?? null,
              scroll,
              ...info,
              errors,
              failedRequests,
              screenshot: `${stamp}.png`,
            };
            results.push(record);
            console.log(`[${stamp}] HTTP ${record.httpStatus} / p95 frame ${scroll.p95FrameMs?.toFixed(1)}ms / ${errors.length} JS errors`);
          } catch (error) {
            results.push({ route: route.path, viewport: viewport.id, locale,
              error: String(error), errors, failedRequests });
            console.error(`[${stamp}]`, error);
          } finally {
            await page.close();
          }
        }
      } finally {
        await context.close();
      }
    }
  }
  const summary = {
    origin,
    capturedAt: new Date().toISOString(),
    browser: browser.version(),
    platform: process.platform,
    node: process.version,
    note: 'Headless diagnostic only. Compare identical environments and inspect screenshots; no guaranteed FPS claims.',
    results,
  };
  await writeFile(resolve(output, 'metrics.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(`\nSaved ${results.length} route captures to ${output}`);
  if (results.some((entry) => entry.error || (entry.httpStatus && entry.httpStatus >= 400))) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
