import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const port = 3112;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
let browser;

try {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(origin)).ok) {
        ready = true;
        break;
      }
    } catch {
      // Server is starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Production server failed to start; run npm run build first.');

  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(origin + '/');
  // The present hero is the floating gaming world, not the retired HUD.
  await page.locator('.dz-showcase-hero').waitFor({ state: 'visible' });
  assert.equal(await page.locator('.dz-showcase-art > .dz-showcase-product').count(), 5);
  assert.match(
    await page.locator('.dz-showcase-island').evaluate((el) => getComputedStyle(el).animationName),
    /dz-showcase-platform-float/,
  );
  assert.equal(await page.locator('.dz-home-sidecar-item').count(), 3);
  const hero = page.locator('.dz-showcase-hero');
  await hero.hover();
  await page.mouse.move(480, 240);
  // No obsolete pointer variables should be written to the new hero.
  assert.equal(await hero.evaluate((el) => el.style.getPropertyValue('--dz-pointer-x')), '');

  await page.locator('.dz-category-tiles > a').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    document.querySelector('.dz-category-tiles > a')?.classList.contains('dz-revealed'),
  );
  // Homepage intentionally curates six tiles; keep this test about usable categories,
  // not an obsolete fixed merchandising count.
  assert.ok(await page.locator('.dz-category-tiles > a').count() >= 6);

  // Newly covered cards and sections reveal once and stay visible on return.
  const banner = page.locator('.dz-digital-banner');
  await banner.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.dz-digital-banner')?.classList.contains('dz-revealed'));
  await page.waitForFunction(() => !document.querySelector('.dz-digital-banner')?.classList.contains('dz-reveal-play'));
  await page.locator('.dz-showcase-hero').scrollIntoViewIfNeeded();
  await banner.scrollIntoViewIfNeeded();
  assert.equal(await banner.evaluate(el => el.classList.contains('dz-reveal-play')), false);

  // The floating Hero stops consuming animation frames when offscreen,
  // while its original animation resumes on return.
  await page.locator('.dz-digital-banner').scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    document.querySelector('.dz-showcase-hero')?.classList.contains('dz-ambient-offscreen'),
  );
  assert.equal(
    await page.locator('.dz-showcase-island').evaluate((el) => getComputedStyle(el).animationPlayState),
    'paused',
  );
  await page.locator('.dz-showcase-hero').scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    !document.querySelector('.dz-showcase-hero')?.classList.contains('dz-ambient-offscreen'),
  );
  assert.equal(
    await page.locator('.dz-showcase-island').evaluate((el) => getComputedStyle(el).animationPlayState),
    'running',
  );

  // Opening animation must not delay close/removal or break keyboard focus.
  const trigger = page.getByRole('button', { name: 'Product categories', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await page.locator('#category-mega').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#category-mega').count(), 0);
  assert.equal(await trigger.evaluate((el) => el === document.activeElement), true);

  await page.goto(origin + '/shop');
  await page.locator('.catalog-product').first().scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.catalog-product')?.classList.contains('dz-revealed'));
  // Product inventory changes as the catalog grows; assert visible cards and
  // interactive add-to-cart feedback rather than a frozen product count.
  assert.ok(await page.locator('.catalog-product').count() > 0);
  const firstAdd = page.getByRole('button', { name: /Add .* to cart/ }).first();
  await firstAdd.click();
  // The current cart button uses a moving → success state, not the retired
  // dz-added-to-cart class. Verify the user-visible success phase.
  await page.locator('.dz-cart-motion.is-success').first().waitFor({ state: 'visible', timeout: 5000 });
  assert.match(await page.locator('.dz-cart-motion.is-success').first().getAttribute('aria-label'), /Added to cart/);

  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/shop', '/cart', '/support']) {
    await page.goto(origin + path);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      `Horizontal overflow on mobile at ${path}`,
    );
  }

  // A visible image element is not enough: verify real decoding and simulate a missing WebP.
  await page.goto(origin + '/cart');
  await page.waitForFunction(() => {
    const img = document.querySelector('.dzc-hero-image');
    return img?.complete && img.naturalWidth > 0 && img.currentSrc.endsWith('/cart-showcase.webp');
  });
  const blockedArtwork = '**/images/cart/cart-showcase.webp';
  await page.route(blockedArtwork, route => route.fulfill({ status: 404, body: '' }));
  await page.reload();
  await page.waitForFunction(() => {
    const img = document.querySelector('.dzc-hero-image');
    return img?.complete && img.naturalWidth > 0 && img.currentSrc.endsWith('/cart-showcase.png');
  });
  await page.unroute(blockedArtwork);

  // Reduced-motion visitors should see everything and never run ambient effects.
  const reduced = await browser.newPage({ reducedMotion: 'reduce' });
  await reduced.goto(origin + '/');
  const heroAnimation = await reduced
    .locator('.dz-showcase-island')
    .evaluate((el) => getComputedStyle(el).animationName);
  assert.equal(heroAnimation, 'none');
  assert.equal(await reduced.locator('.dz-showcase-art').isVisible(), true);
  assert.equal(await reduced.locator('.dz-reveal-play').count(), 0);
  await reduced.close();

  assert.deepEqual(errors, []);
  console.log('PASS: current floating hero, scroll reveals, menu keyboard, cart feedback, mobile overflow, reduced motion');
} finally {
  await browser?.close();
  server.kill();
}
