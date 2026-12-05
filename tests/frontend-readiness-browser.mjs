import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const port = 3127;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(port),
    HOST: '127.0.0.1',
    DATABASE_URL: '',
    NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'false',
    NUXT_PUBLIC_SUPPORT_EMAIL: 'support@example.test', // CI-only mailbox; no email is sent.
  },
  stdio: 'ignore',
});
let browser;

async function checkNoOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(
    overflow.scrollWidth <= overflow.width + 1,
    `Horizontal overflow at ${label}: ${JSON.stringify(overflow)}`,
  );
}

try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(base)).ok) { ready = true; break; }
    } catch { /* Build is starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, 'Build the frontend with npm run build before running this browser test.');
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const shotsDir = 'artifacts/frontend-readiness';
  await mkdir(shotsDir, { recursive: true });
  const runtimeErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));

  // Real clicks on the existing demo catalog persist through navigation/reload.
  await page.goto(base + '/shop?category=peripherals&subcategory=headsets');
  // Guests must see the login icon, not just an empty accessible link.
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const signIn = page.locator('.dz-header-login-button');
    await signIn.locator('svg').waitFor({ state: 'visible' });
    assert.ok(await signIn.locator('svg').evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.width >= 16 && r.height >= 16 && r.left >= 0 && r.right <= innerWidth;
    }), 'Guest login icon must remain visible and inside the viewport');
    assert.equal(await signIn.getAttribute('href'), '/login');
    if (width === 320) {
      await page.screenshot({ path: `${shotsDir}/en-320-guest-header.png` });
    }
  }
  const add = page.getByRole('button', { name: /Add Pulse Wireless Headset to cart/i });
  await add.click();
  await page.goto(base + '/cart');
  await page.getByRole('heading', { name: 'Pulse Wireless Headset' }).waitFor();
  await page.getByRole('button', { name: /Continue to checkout/i }).click();
  await page.waitForURL('**/checkout');
  await page.getByRole('heading', { name: 'Contact information' }).waitFor();
  await page.getByRole('button', { name: 'Review order' }).click();
  await page.getByRole('alert').getByText('Please complete the required fields before reviewing.').waitFor();
  await page.getByLabel('Full name').fill('Test Player');
  await page.getByLabel('Email address').fill('player@example.com');
  await page.getByLabel('City').fill('Example City');
  await page.getByLabel('Delivery address').fill('123 Sample Road, Unit 1');
  await page.getByRole('button', { name: 'Review order' }).click();
  await page.getByRole('heading', { name: 'Review your details' }).waitFor();
  assert.equal(await page.getByRole('button', { name: /Pay securely/i }).isDisabled(), true);
  await page.reload();
  await page.getByRole('heading', { name: 'Contact information' }).waitFor();
  assert.equal(await page.getByText('Your cart is empty').count(), 0);

  // Demo account settings are usable and persist without a backend.
  await page.goto(base + '/login');
  assert.ok(await page.locator('.auth-form').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 20);
  await page.locator('#email').fill('player@example.com');
  await page.locator('#password').fill('demo-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/account');
  await page.locator('.dz-dashboard').waitFor();
  // Keyboard Escape must close the account flyout and restore trigger focus.
  const profileTrigger = page.locator('.header-profile-trigger');
  await profileTrigger.click();
  await page.locator('#account-menu').waitFor();
  await page.locator('#account-menu a').first().focus();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#account-menu').count(), 0);
  assert.equal(await profileTrigger.evaluate((el) => el === document.activeElement), true,
    'Account menu should return keyboard focus after Escape');
  // A local demo profile can be edited and restored after navigation.
  await page.goto(base + '/account/profile');
  await page.locator('#profile-2').fill('Test');
  await page.locator('#profile-3').fill('Player');
  await page.getByRole('button', { name: /Save changes/i }).click();
  await page.getByText('Profile updated successfully.').waitFor();
  await page.goto(base + '/account');
  await page.locator('.dz-dash-details').getByText('Test Player').waitFor();
  await page.goto(base + '/account/settings');
  await page.getByRole('heading', { name: 'Reduced motion' }).waitFor();
  await page.locator('.dz-preferences-switch').click();
  assert.equal(await page.locator('html').evaluate(el => el.classList.contains('dz-reduced-motion')), true);
  await page.reload();
  await page.getByRole('heading', { name: 'Reduced motion' }).waitFor();
  assert.equal(await page.getByLabel('Reduce motion').isChecked(), true);
  await page.getByRole('button', { name: /فارسی/ }).last().click();
  // Language state updates reactively; allow hydration/watchers to settle.
  await page.waitForFunction(() => document.documentElement.dir === 'rtl');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dir === 'rtl');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.getByRole('heading', { name: 'زبان سایت' }).waitFor();
  await page.goto(base + '/account/orders');
  await page.locator('.dz-orders-v2-empty').getByRole('heading').waitFor();
  await page.getByText('ثبت سفارش واقعی هنوز فعال نیست').waitFor();
  assert.equal(await page.getByText('SAMPLE-1024').count(), 0, 'No fictional orders may appear');
  assert.equal(await page.getByRole('button', { name: 'نمایش سفارش‌های نمونه' }).count(), 0, 'Demo order toggle is intentionally removed');

  // The above-the-fold hero must not compete with five other high-priority
  // images. Visual layout remains identical at all responsive breakpoints.
  await page.goto(base + '/');
  assert.equal(await page.locator('.dz-showcase-product[fetchpriority="high"]').count(), 1);
  assert.equal(await page.locator('.dz-showcase-keyboard[loading="lazy"]').count(), 1);
  assert.equal(await page.locator('.dz-showcase-controller[loading="lazy"]').count(), 1);
  assert.equal(await page.locator('.dz-showcase-headset[loading="lazy"]').count(), 1);

  // Regression matrix for narrow screens and both text directions.
  for (const width of [320, 370, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/shop', '/cart', '/checkout', '/setup-builder', '/account', '/account/settings', '/account/orders']) {
      await page.goto(base + path);
      await page.evaluate(() => document.fonts.ready);
      await checkNoOverflow(page, `fa ${width} ${path}`);
      if (path === '/') {
        const header = page.locator('.dz-header');
        const fit = await header.evaluate(el => {
          const selectors = '.dz-logo, .dz-search, .dz-header-actions-refined, .dz-header-nav > nav a, .dz-mobile-categories, .dz-desktop-categories';
          return [...el.querySelectorAll(selectors)].filter(node => node.getClientRects().length).every(node => {
            const rect = node.getBoundingClientRect();
            return rect.width > 0 && rect.left >= -1 && rect.right <= innerWidth + 1;
          });
        });
        assert.ok(fit, 'Every visible header control must fit the viewport');
        assert.equal(await header.locator('.dz-header-nav > nav a').count(), 4);
        const actionsGap = await header.locator('.dz-header-actions-refined').evaluate(el => parseFloat(getComputedStyle(el).columnGap));
        assert.ok(actionsGap >= (width <= 370 ? 7 : width <= 760 ? 9 : 14), 'Header action spacing');
        if (width === 320 || width === 390) {
          await header.locator('.dz-mobile-categories').click();
          const drawer = page.locator('.ui-drawer[open]');
          await drawer.waitFor();
          assert.ok(await drawer.locator('.category-navigation a').count() > 0);
          await page.keyboard.press('Escape');
          await drawer.waitFor({ state: 'hidden' });
          await header.locator('.dz-language-trigger').click();
          const menu = header.locator('.dz-language-menu');
          await menu.waitFor();
          assert.ok(await menu.evaluate(el => {
            const r = el.getBoundingClientRect();
            return r.left >= -1 && r.right <= innerWidth + 1;
          }), 'Language menu must fit narrow phones');
          await page.keyboard.press('Escape');
          await menu.waitFor({ state: 'hidden' });
        }
      }
      if (path === '/setup-builder') {
        assert.ok(await page.locator('.studio-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= (width <= 790 ? 24 : width < 1100 ? 20 : 18), 'Builder panel gap');
      }
      if (path.startsWith('/account')) {
        assert.ok(await page.locator('.account-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24,
          'Account panels need separation');
      }
      if (path === '/account/settings') {
        assert.ok(await page.locator('.dz-preferences').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 22,
          'Settings cards need separation');
      }
      if (path === '/cart') {
        assert.ok(await page.locator('.dzc-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24,
          'Cart panels need breathing room');
      }
      if (path === '/checkout' && await page.locator('.dz-checkout-layout').count()) {
        assert.ok(await page.locator('.dz-checkout-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24,
          'Checkout panels need breathing room');
      }
      if (path === '/') {
        const spacing = await page.locator('.dz-home-category-tiles').evaluate(el => ({
          grid: parseFloat(getComputedStyle(el).columnGap),
          section: parseFloat(getComputedStyle(el.closest('.dz-home-categories-section')).marginBlockStart),
        }));
        assert.ok(spacing.grid >= (width <= 760 ? 16 : 18), 'Category cards need breathing room');
        assert.ok(spacing.section >= (width <= 760 ? 44 : width <= 1199 ? 52 : 60), 'Home category section needs separation');
      }
      // Capture narrow-screen CSS baseline for later human visual comparison.
      if ([320, 370].includes(width) &&
          ['/', '/shop', '/cart', '/setup-builder'].includes(path)) {
        const slug = path === '/' ? 'home' : path.slice(1);
        await page.screenshot({
          path: `${shotsDir}/fa-${width}-${slug}.png`,
          fullPage: true, animations: 'disabled',
        });
      }
      if (width === 390 && path === '/account/settings') {
        const accountNav = page.locator('.account-sidebar nav');
        assert.equal(await accountNav.getByRole('link').count(), 6, 'Account navigation must show all six destinations');
        assert.equal(await accountNav.evaluate(el => el.scrollWidth <= el.clientWidth + 1),
          true, 'Account mobile navigation must fit without sideways scrolling');
        assert.equal(await page.locator('.dz-chat-widget').count(), 0, 'Chat must not cover account forms');
      }
      if ((width === 390 && ['/checkout', '/account/settings'].includes(path)) ||
          (width === 1440 && path === '/')) {
        const name = path === '/' ? 'fa-home-desktop' : 'fa-' + path.slice(1).replaceAll('/', '-');
        await page.screenshot({ path: `${shotsDir}/${name}.png`, fullPage: true, animations: 'disabled' });
      }
    }
  }
  await page.goto(base + '/account/settings');
  await page.getByRole('button', { name: /English/ }).click();
  await page.locator('html[dir="ltr"]').waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  for (const width of [320, 370, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/', '/shop', '/cart', '/checkout', '/setup-builder', '/account/settings']) {
      await page.goto(base + path);
      await page.evaluate(() => document.fonts.ready);
      await checkNoOverflow(page, `en ${width} ${path}`);
      if (path === '/') {
        const header = page.locator('.dz-header');
        const fit = await header.evaluate(el => {
          const selectors = '.dz-logo, .dz-search, .dz-header-actions-refined, .dz-header-nav > nav a, .dz-mobile-categories, .dz-desktop-categories';
          return [...el.querySelectorAll(selectors)].filter(node => node.getClientRects().length).every(node => {
            const rect = node.getBoundingClientRect();
            return rect.width > 0 && rect.left >= -1 && rect.right <= innerWidth + 1;
          });
        });
        assert.ok(fit, 'Every visible header control must fit the viewport');
        assert.equal(await header.locator('.dz-header-nav > nav a').count(), 4);
        const actionsGap = await header.locator('.dz-header-actions-refined').evaluate(el => parseFloat(getComputedStyle(el).columnGap));
        assert.ok(actionsGap >= (width <= 370 ? 7 : width <= 760 ? 9 : 14), 'Header action spacing');
        if (width === 320 || width === 390) {
          await header.locator('.dz-mobile-categories').click();
          const drawer = page.locator('.ui-drawer[open]');
          await drawer.waitFor();
          assert.ok(await drawer.locator('.category-navigation a').count() > 0);
          await page.keyboard.press('Escape');
          await drawer.waitFor({ state: 'hidden' });
          await header.locator('.dz-language-trigger').click();
          const menu = header.locator('.dz-language-menu');
          await menu.waitFor();
          assert.ok(await menu.evaluate(el => {
            const r = el.getBoundingClientRect();
            return r.left >= -1 && r.right <= innerWidth + 1;
          }), 'Language menu must fit narrow phones');
          await page.keyboard.press('Escape');
          await menu.waitFor({ state: 'hidden' });
        }
      }
      if (path === '/setup-builder') {
        assert.ok(await page.locator('.studio-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= (width <= 790 ? 24 : width < 1100 ? 20 : 18), 'Builder panel gap');
      }
      if (path.startsWith('/account')) {
        assert.ok(await page.locator('.account-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24,
          'Account panels need separation');
      }
      if (path === '/account/settings') {
        assert.ok(await page.locator('.dz-preferences').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 22,
          'Settings cards need separation');
      }
      if (path === '/cart') {
        assert.ok(await page.locator('.dzc-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24,
          'Cart panels need breathing room');
      }
      if (path === '/checkout' && await page.locator('.dz-checkout-layout').count()) {
        assert.ok(await page.locator('.dz-checkout-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24,
          'Checkout panels need breathing room');
      }
      if (path === '/') {
        const spacing = await page.locator('.dz-home-category-tiles').evaluate(el => ({
          grid: parseFloat(getComputedStyle(el).columnGap),
          section: parseFloat(getComputedStyle(el.closest('.dz-home-categories-section')).marginBlockStart),
        }));
        assert.ok(spacing.grid >= (width <= 760 ? 16 : 18), 'Category cards need breathing room');
        assert.ok(spacing.section >= (width <= 760 ? 44 : width <= 1199 ? 52 : 60), 'Home category section needs separation');
      }
      if ([320, 370].includes(width) &&
          ['/', '/shop', '/cart', '/setup-builder'].includes(path)) {
        const slug = path === '/' ? 'home' : path.slice(1);
        await page.screenshot({
          path: `${shotsDir}/en-${width}-${slug}.png`,
          fullPage: true, animations: 'disabled',
        });
      }
      if (width === 390 && path === '/shop') await page.screenshot({
        path: `${shotsDir}/en-shop-mobile.png`, fullPage: true, animations: 'disabled',
      });
    }
  }

  // Only an explicit user's email app can send a support request.
  await page.goto(base + '/support');
  await checkNoOverflow(page, 'en 390 support');
  assert.ok(await page.locator('.support-form').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 20);
  assert.ok(await page.locator('.support-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 26);
  await page.getByLabel('Your name').fill('Test Player');
  await page.getByLabel('Email address').fill('support-test@example.com');
  await page.getByLabel('What can we help with?').selectOption('account');
  await page.getByLabel('Your message').fill('I have an account question.');
  await page.getByRole('button', { name: 'Prepare email draft' }).click();
  const emailLink = page.getByRole('link', { name: 'Open email app' });
  await emailLink.waitFor();
  const mailto = await emailLink.getAttribute('href');
  assert.ok(mailto?.startsWith('mailto:support@example.test?'), 'Support only creates a mailto draft');
  assert.match(decodeURIComponent(mailto), /I have an account question/);
  assert.match(decodeURIComponent(mailto), /support-test@example.com/);
  // Editing the form must invalidate stale email drafts.
  await page.getByLabel('Your message').fill('Updated account question.');
  assert.equal(await emailLink.count(), 0);
  // Do not send visitors to unrelated social-platform home pages.
  assert.equal(await page.locator('.dz-footer-social a').count(), 0);
  assert.equal(await page.locator('.dz-footer-social [aria-disabled="true"]').count(), 5);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: `${shotsDir}/en-support-mobile.png`, fullPage: true, animations: 'disabled',
  });

  // Brand-owned not-found recovery keeps visitors inside the storefront.
  const notFound = await page.goto(base + '/this-route-does-not-exist');
  assert.equal(notFound?.status(), 404);
  await page.getByRole('heading', { name: 'This page is off the map.' }).waitFor();
  await checkNoOverflow(page, 'en 404');
  await page.getByRole('button', { name: 'Return to store' }).click();
  await page.waitForURL(base + '/');

  assert.deepEqual(runtimeErrors, [], 'No uncaught browser errors expected');
  console.log('PASS frontend readiness: persisted cart, checkout preview, settings, support draft, footer, RTL, mobile and 404');
} finally {
  await browser?.close();
  server.kill();
}
