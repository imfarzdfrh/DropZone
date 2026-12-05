import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const port = 3114;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* Booting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Run npm run build before browser checks.');
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto(base + '/');
  const nav = page.getByRole('link', { name: 'Build Setup' });
  assert.equal(await nav.getAttribute('href'), '/setup-builder');
  await nav.click();
  await page.waitForURL('**/setup-builder');
  const ssr = await page.request.get(base + '/setup-builder');
  assert.equal(ssr.status(), 200, 'Direct SSR should not produce 500');
  await page.locator('.studio-stage').waitFor();
  assert.equal(await page.locator('.studio-summary-item').count(), 6);
  assert.match(await page.locator('.studio-report-title').innerText(), /NOT VERIFIED/,
    'Demo inventory must never be presented as fully compatible');
  assert.equal(await page.locator('.studio-progress-track').getAttribute('aria-valuenow'), '50');
  assert.equal((await page.locator('.studio-summary-purchase .studio-grand-total strong').textContent())?.trim(), '$974');
  assert.equal(await page.locator('.focused-product-count').textContent(), 'Model 2 of 2');
  // Desktop builder is one screen: no document-level vertical overflow.
  // Extra model/brand results may scroll inside their own bounded controls.
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }]) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({
      pageHeight: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      viewportHeight: window.innerHeight,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    }));
    assert.ok(dimensions.pageHeight <= dimensions.viewportHeight + 2,
      `Desktop builder must fit in one viewport at ${viewport.width}x${viewport.height}: ${JSON.stringify(dimensions)}`);
    assert.equal(dimensions.horizontalOverflow, false, 'Desktop builder must not overflow horizontally');
    assert.ok(await page.locator('.studio-layout').evaluate(el => parseFloat(getComputedStyle(el).columnGap)) >= 18, 'Desktop builder panels need separation');
    const visiblePanels = await page.locator('.studio-library, .studio-stage, .studio-inspector').evaluateAll(
      panels => panels.every(panel => {
        const rect = panel.getBoundingClientRect();
        return rect.top >= -2 && rect.bottom <= innerHeight + 2;
      }),
    );
    assert.ok(visiblePanels, 'Desktop library, preview and action bar must remain on-screen');
    const readability = await page.evaluate(() => {
      const size = selector => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      return {
        title: size('.studio-mini-title'),
        summary: size('.studio-summary-heading h2'),
        category: size('.studio-category-grid button'),
        brand: size('.studio-brand-label'),
        product: size('.focused-product-name'),
        description: size('.focused-product-summary'),
        report: size('.studio-report-title'),
        cart: size('.studio-add-cart'),
      };
    });
    assert.ok(readability.title >= 16 && readability.summary >= 16, 'Panel titles must be readable');
    assert.ok(readability.category >= 13 && readability.brand >= 13, 'Category and brand labels must be readable');
    assert.ok(readability.product >= 24 && readability.description >= 14, 'Preview typography must be readable');
    assert.ok(readability.report >= 14 && readability.cart >= 14, 'Summary and purchase typography must be readable');
    assert.ok(await page.locator('.studio-layout').evaluate(el => parseFloat(getComputedStyle(el).columnGap)) >= 24);
    assert.ok(await page.locator('.studio-library-body').evaluate(el => getComputedStyle(el).overflowY === 'auto'));
    const previewFooter = await page.locator('.focused-product-details').evaluate(el => ({
      client: el.clientHeight, scroll: el.scrollHeight,
    }));
    assert.ok(previewFooter.scroll <= previewFooter.client + 2,
      'Selected product information should have no nested scrollbar');
    const productLayout = await page.locator('.focused-product-showcase').evaluate(showcase => {
      const details = showcase.querySelector('.focused-product-details');
      const stage = showcase.querySelector('.focused-product-stage');
      const name = showcase.querySelector('.focused-product-name');
      const summary = showcase.querySelector('.focused-product-summary');
      const price = showcase.querySelector('.focused-product-price strong');
      const eyebrow = showcase.querySelector('.focused-product-eyebrow');
      const d = details.getBoundingClientRect(), s = stage.getBoundingClientRect();
      return {
        detailsBeforeImage: d.bottom <= s.top + 2,
        titleSize: parseFloat(getComputedStyle(name).fontSize),
        summarySize: parseFloat(getComputedStyle(summary).fontSize),
        priceSize: parseFloat(getComputedStyle(price).fontSize),
        eyebrowSize: parseFloat(getComputedStyle(eyebrow).fontSize),
      };
    });
    assert.equal(productLayout.detailsBeforeImage, true, 'Selected product information must appear above the image');
    assert.ok(productLayout.titleSize >= 18, 'Product title must remain readable');
    assert.ok(productLayout.summarySize >= 12, 'Product specification summary should not be tiny');
    assert.ok(productLayout.priceSize >= 23, 'Price must be prominent');
    assert.ok(productLayout.eyebrowSize >= 11, 'Selected product label must remain readable');
  }
  await page.setViewportSize({ width: 1440, height: 900 });


  // Every builder category has an independent brand directory.
  for (const name of ['Monitor', 'Keyboard', 'Mouse', 'Desk']) {
    await page.locator('.studio-category-grid').getByRole('button', { name, exact: true }).click();
    assert.ok(await page.locator('.studio-brand-filter .studio-brand-option').count() >= 2,
      `Brand options missing for ${name}`);
  }
  await page.getByRole('button', { name: 'PC build' }).click();
  for (const name of ['Case', 'Motherboard', 'Processor', 'Graphics card', 'Memory', 'Power supply', 'CPU cooler', 'Storage']) {
    await page.locator('.studio-category-grid').getByRole('button', { name, exact: true }).click();
    assert.ok(await page.locator('.studio-brand-filter .studio-brand-option').count() >= 2,
      `Brand options missing for ${name}`);
  }
  await page.getByRole('button', { name: 'Desk gear' }).click();

  // No room collage: the middle contains ONE selected product with useful specs.
  assert.equal(await page.locator('.studio-scene-art').count(), 0);
  assert.equal(await page.locator('.studio-hotspot').count(), 0);
  // An out-in Vue transition temporarily unmounts the outgoing illustration.
  // Wait for the replacement image to be visible before asserting its count.
  await page.locator('.focused-product-image').waitFor({ state: 'visible' });
  assert.equal(await page.locator('.focused-product-image').count(), 1);
  assert.match(await page.locator('.focused-product-image').getAttribute('src'), /\/monitor\.svg$/);
  await page.locator('.focused-product-name').getByText('Horizon 27 Gaming Monitor').waitFor();
  await page.locator('.focused-floating-specs').getByText('180 Hz').waitFor();
  // Product specifications live inside the SAME preview frame, left and right
  // of the artwork. The old bottom technical-specification grid is gone.
  assert.equal(await page.locator('.focused-product-specification').count(), 0);
  assert.equal(await page.locator('.focused-spec-panel').count(), 2);
  assert.equal(await page.locator('.focused-spec-panel--left .focused-side-spec').count(), 2);
  assert.equal(await page.locator('.focused-spec-panel--right .focused-side-spec').count(), 1);
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }]) {
    await page.setViewportSize(viewport);
    const geometry = await page.locator('.focused-product-stage').evaluate(stage => {
      const bounds = stage.getBoundingClientRect();
      const left = stage.querySelector('.focused-spec-panel--left')?.getBoundingClientRect();
      const right = stage.querySelector('.focused-spec-panel--right')?.getBoundingClientRect();
      if (!left || !right) return null;
      const midX = (bounds.left + bounds.right) / 2;
      return {
        inside: left.left >= bounds.left && right.right <= bounds.right
          && left.top >= bounds.top && right.bottom <= bounds.bottom,
        onSides: left.right < midX && right.left > midX,
      };
    });
    assert.ok(geometry?.inside, 'Both floating spec cards should stay inside the product stage');
    assert.ok(geometry?.onSides, 'Spec cards must flank, not cover, the centered product');
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // The full illustration (including monitor stand) stays centered, not
  // cropped by an intrinsic grid track at either desktop viewport height.
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }]) {
    await page.setViewportSize(viewport);
    const imageFit = await page.locator('.focused-product-image').evaluate(img => {
      const image = img.getBoundingClientRect();
      const visual = img.closest('.focused-product-visual');
      const frame = img.closest('.focused-product-stage').getBoundingClientRect();
      const visualBox = visual.getBoundingClientRect();
      const style = getComputedStyle(img);
      const visualStyle = getComputedStyle(visual);
      return {
        objectFit: style.objectFit,
        transform: style.transform,
        absoluteFrame: visualStyle.position === 'absolute',
        frameWithin: visualBox.left >= frame.left - 2 && visualBox.right <= frame.right + 2
          && visualBox.top >= frame.top - 2 && visualBox.bottom <= frame.bottom + 2,
        imageWithin: image.left >= frame.left - 2 && image.right <= frame.right + 2
          && image.top >= frame.top - 2 && image.bottom <= frame.bottom + 2,
        centered: Math.abs((visualBox.left + visualBox.right) / 2 - (frame.left + frame.right) / 2) <= 2,
      };
    });
    assert.equal(imageFit.objectFit, 'contain');
    assert.equal(imageFit.transform, 'none');
    assert.equal(imageFit.absoluteFrame, true, 'Image wrapper must not expand the grid track');
    assert.equal(imageFit.frameWithin, true, 'Artwork frame must fit in the preview');
    assert.equal(imageFit.imageWithin, true, 'Product illustration must stay in the preview');
    assert.equal(imageFit.centered, true, 'Artwork should remain centered');
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // Arrow buttons and the keyboard both cycle the current category's models.
  // The image is central; the Stitch-inspired spec cards flank it.
  assert.equal(await page.locator('.studio-summary-heading').count(), 1);
  assert.equal(await page.locator('.studio-summary-scroll .studio-summary-item').count(), 6);
  // Redundant confirm action is gone; saving is unambiguously in the sidebar.
  assert.equal(await page.locator('.focused-confirm-button').count(), 0);
  assert.equal(await page.locator('.studio-stage-top').count(), 0);
  assert.equal(await page.locator('.dz-chat-widget').count(), 0, 'Support launcher must not overlap the builder');
  const saveColors = await page.locator('.studio-inspector-actions .studio-save-btn').evaluate(button => ({
    foreground: getComputedStyle(button).color,
    background: getComputedStyle(button).backgroundColor,
  }));
  assert.equal(saveColors.foreground, 'rgb(244, 234, 255)', 'Save button label must remain legible');
  assert.equal(saveColors.background, 'rgb(52, 38, 79)', 'Save button needs visible background');
  // Brand choices are uniformly-styled logo placeholders above their name.
  // No tiny numeric pills; long brand directories scroll vertically in place.
  const brandGeometry = await page.locator('.studio-brand-options').evaluate(group => {
    const tiles = [...group.querySelectorAll('.studio-brand-option')];
    const first = tiles[0];
    const logo = first?.querySelector('.studio-brand-mark svg');
    const label = first?.querySelector('.studio-brand-label');
    const logoBounds = logo?.getBoundingClientRect();
    const labelBounds = label?.getBoundingClientRect();
    const groupStyles = getComputedStyle(group);
    return {
      grid: groupStyles.display,
      columns: groupStyles.gridTemplateColumns.trim().split(/\s+/).length,
      scrollbar: groupStyles.scrollbarWidth,
      tiles: tiles.length,
      logos: group.querySelectorAll('.studio-brand-mark svg').length,
      counts: group.querySelectorAll('.studio-brand-option small').length,
      stacked: !!logoBounds && !!labelBounds && logoBounds.bottom <= labelBounds.top + 2,
    };
  });
  assert.equal(brandGeometry.grid, 'grid');
  assert.equal(brandGeometry.columns, 3, 'Brand tiles should form three compact columns');
  assert.equal(brandGeometry.scrollbar, 'thin', 'Long brand lists should scroll vertically');
  assert.equal(brandGeometry.logos, brandGeometry.tiles, 'Every brand tile should use the same placeholder SVG');
  assert.equal(brandGeometry.counts, 0, 'Brand count pills have been removed');
  assert.equal(brandGeometry.stacked, true, 'Brand name must be below its logo');
  await page.getByRole('button', { name: 'Next model' }).click();
  await page.locator('.focused-product-name').getByText('Velocity 24 FHD').waitFor();
  await page.locator('.focused-floating-specs').getByText('165 Hz').waitFor();
  assert.equal(await page.locator('.focused-side-spec').count(), 3);
  await page.locator('.focused-product-stage').focus();
  await page.keyboard.press('ArrowLeft');
  await page.locator('.focused-product-name').getByText('Horizon 27 Gaming Monitor').waitFor();
  await page.getByRole('button', { name: 'Previous model' }).click();
  await page.locator('.focused-product-name').getByText('Velocity 24 FHD').waitFor();
  await page.getByRole('button', { name: 'Next model' }).click();
  await page.locator('.focused-product-name').getByText('Horizon 27 Gaming Monitor').waitFor();
  assert.equal(await page.locator('.studio-inspector-product').count(), 0);
  assert.equal(await page.locator('.studio-palette').count(), 0);
  assert.equal(await page.locator('.studio-cart-link').count(), 0);


  // Unstocked brands are discoverable, but they never fabricate products.
  const brands = page.locator('.studio-brand-filter');
  await brands.getByRole('button', { name: /ASUS/ }).click();
  await page.getByText('No models found for this brand').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Next model' }).isDisabled(), true);

  await page.locator('.focused-product-name').getByText('Horizon 27 Gaming Monitor').waitFor();
  await brands.getByRole('button', { name: /All brands/ }).click();
  assert.equal(await page.locator('.studio-product-tile').count(), 2);

  // Every category changes the SINGLE visible image and the specification block.
  await page.locator('.studio-category-grid').getByRole('button', { name: 'Keyboard' }).click();
  await page.locator('.focused-product-name').getByText('Strike 75 Mechanical Keyboard').waitFor();
  await page.locator('.focused-product-image[src$="/keyboard.svg"]').waitFor();
  assert.match(await page.locator('.focused-product-image').getAttribute('src'), /\/keyboard\.svg$/);
  await page.locator('.focused-floating-specs').getByText(/75% mechanical/i).waitFor();
  await page.locator('.studio-category-grid').getByRole('button', { name: 'Mouse' }).click();
  await page.locator('.focused-product-image[src$="/mouse.svg"]').waitFor();
  assert.match(await page.locator('.focused-product-image').getAttribute('src'), /\/mouse\.svg$/);
  await page.locator('.focused-floating-specs').getByText(/26K optical sensor/i).waitFor();
  await page.locator('.studio-category-grid').getByRole('button', { name: 'Case' }).click();
  await page.locator('.focused-product-image[src$="/pc.svg"]').waitFor();
  assert.match(await page.locator('.focused-product-image').getAttribute('src'), /\/pc\.svg$/);
  await page.locator('.focused-floating-specs').getByText(/360 mm GPU/i).waitFor();

  // Model changes within the same category must update refresh rate, name and price.
  await page.getByRole('button', { name: 'Desk gear' }).click();
  await page.getByRole('button', { name: 'Velocity 24 FHD' }).click();
  await page.locator('.focused-product-name').getByText('Velocity 24 FHD').waitFor();
  await page.locator('.focused-floating-specs').getByText('165 Hz').waitFor();

  // The simplified studio no longer exposes a lighting palette or cart shortcut.
  assert.equal(await page.locator('.studio-palette').count(), 0);
  assert.equal(await page.locator('.studio-cart-link').count(), 0);
  await page.getByRole('button', { name: 'Save setup', exact: true }).click();
  await page.getByRole('status').getByText(/saved in this browser/i).waitFor();
  await page.reload();
  await page.locator('.focused-product-name').getByText('Velocity 24 FHD').waitFor();

  // PC internals retain the old compatibility checks and have their own artwork.
  await page.getByRole('button', { name: 'PC build' }).click();
  await page.locator('.focused-product-image[src$="/motherboard.svg"]').waitFor();
  assert.match(await page.locator('.focused-product-image').getAttribute('src'), /\/motherboard\.svg$/);
  await page.locator('.focused-floating-specs').getByText('AM5').waitFor();
  assert.match(await page.locator('.focused-product-inline-disclaimer').innerText(), /Official source/);
  assert.match(await page.locator('.focused-product-inline-disclaimer a').getAttribute('href'), /asus.com/);
  await page.locator('.studio-category-grid').getByRole('button', { name: 'Processor' }).click();
  await brands.getByRole('button', { name: /Intel.*Core/ }).click();
  assert.equal(await page.locator('.studio-product-tile').count(), 1);
  await page.getByRole('button', { name: 'Intel Core i5-12400F' }).click();
  await page.getByText(/CPU socket LGA1700 does not match motherboard socket AM5/).waitFor();
  assert.match(await page.locator('.studio-report-title').innerText(), /INCOMPATIBLE/);
  assert.ok(await page.locator('.studio-report-issue.critical').count() >= 1,
    'A manufacturer-sourced CPU/socket conflict must be blocking');
  await brands.getByRole('button', { name: /AMD.*Ryzen/ }).click();
  assert.equal(await page.locator('.studio-product-tile').count(), 2);
  await page.getByRole('button', { name: 'AMD Ryzen 5 7600' }).click();
  assert.equal(await page.locator('.studio-report-issue.critical').count(), 0);
  assert.match(await page.locator('.studio-report-title').innerText(), /NOT VERIFIED/,
    'Passing only the socket check must not imply full compatibility');

  // GPU facets are chip vendors: NVIDIA / AMD / Intel.
  await page.locator('.studio-category-grid').getByRole('button', { name: 'Graphics card' }).click();
  await brands.getByRole('button', { name: /NVIDIA.*GeForce/ }).click();
  assert.equal(await page.locator('.studio-product-tile').count(), 1);
  await page.locator('.studio-product-tile').getByText('GeForce RTX 4070 SUPER').waitFor();
  await brands.getByRole('button', { name: /AMD.*Radeon/ }).click();
  assert.equal(await page.locator('.studio-product-tile').count(), 2);
  await brands.getByRole('button', { name: /Intel.*Arc/ }).click();
  assert.equal(await page.locator('.studio-product-tile').count(), 1);
  await page.locator('.studio-product-tile').getByText('Intel Arc B580 (Demo)').click();
  await page.locator('.focused-product-name').getByText('Intel Arc B580 (Demo)').waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'PC build' }).click();
  await page.locator('.studio-category-grid').getByRole('button', { name: 'Graphics card' }).click();
  await brands.getByRole('button', { name: /Intel.*Arc/ }).waitFor();
  assert.equal(await brands.getByRole('button', { name: /Intel.*Arc/ }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.studio-product-tile').count(), 1);
  await page.getByRole('button', { name: 'Restore default setup' }).click();
  assert.equal(await page.locator('.studio-report-issue.critical').count(), 0);
  await page.getByRole('button', { name: /Add 4 catalog items to cart/ }).click();
  await page.goto(base + '/cart');
  // The cart initially SSR-renders empty and then restores the demo items
  // from localStorage after hydration. Check the settled client-side state.
  await page.locator('.cart-line').nth(3).waitFor({ state: 'visible' });
  assert.equal(await page.locator('.cart-line').count(), 4);

  await page.goto(base + '/setup-builder');
  await page.locator('.dz-language-trigger').click();
  await page.getByRole('button', { name: 'فارسی', exact: true }).click();
  await page.locator('.studio-stage').waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.locator('.focused-floating-specs').waitFor();
  await page.locator('.focused-floating-specs').getByText('۱۸۰ هرتز').waitFor();
  // In RTL, the left chevron advances and the right chevron goes back.
  // Accessible names and keyboard arrows must follow those visible directions.
  const rtlLeft = page.locator('.focused-model-prev');
  const rtlRight = page.locator('.focused-model-next');
  assert.equal(await rtlLeft.getAttribute('aria-label'), 'مدل بعدی');
  assert.equal(await rtlRight.getAttribute('aria-label'), 'مدل قبلی');
  await rtlLeft.click();
  await page.locator('.focused-product-name').getByText('مانیتور ولوسیتی ۲۴ FHD').waitFor();
  await rtlRight.click();
  await page.locator('.focused-product-name').getByText('مانیتور گیمینگ هورایزن ۲۷').waitFor();
  await page.locator('.focused-product-stage').focus();
  await page.keyboard.press('ArrowLeft');
  await page.locator('.focused-product-name').getByText('مانیتور ولوسیتی ۲۴ FHD').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.locator('.focused-product-name').getByText('مانیتور گیمینگ هورایزن ۲۷').waitFor();
  // The GPU category belongs to the PC tab; navigate there first in RTL.
  await page.getByRole('button', { name: 'قطعات کیس' }).click();
  await page.locator('.studio-category-grid').getByRole('button', { name: 'کارت گرافیک' }).click();
  await brands.getByRole('button', { name: /انویدیا/ }).click();
  await page.locator('.studio-product-tile').getByText('GeForce RTX 4070 SUPER').waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/setup-builder');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true,
    'No Persian mobile horizontal overflow');
  assert.ok(await page.locator('.studio-category-grid button').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= 13);
  assert.ok(await page.locator('.studio-summary-heading h2').evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= 16);
  assert.ok(await page.locator('.focused-product-name').evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= 24);
  assert.ok(await page.locator('.studio-layout').evaluate(el => parseFloat(getComputedStyle(el).rowGap)) >= 24, 'Mobile builder panels need separation');
  assert.ok(await page.locator('.studio-category-grid').evaluate(el => parseFloat(getComputedStyle(el).columnGap)) >= 9, 'Mobile category cards need separation');
  const mobileSpecsInside = await page.locator('.focused-product-stage').evaluate(stage => {
    const stageBox = stage.getBoundingClientRect();
    return [...stage.querySelectorAll('.focused-spec-panel')].every(panel => {
      const rect = panel.getBoundingClientRect();
      return rect.left >= stageBox.left - 1 && rect.right <= stageBox.right + 1
        && rect.top >= stageBox.top - 1 && rect.bottom <= stageBox.bottom + 1;
    });
  });
  assert.equal(mobileSpecsInside, true, 'Mobile spec panels should stay inside the image frame');
  await page.locator('.dz-language-trigger').click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true,
    'No English mobile horizontal overflow');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.focused-product-image').evaluate(el => getComputedStyle(el).transitionDuration),
    '0s');

  // A dedicated Start over button must clear the draft instead of silently
  // restoring demo components. Confirm/cancel are reachable in the sidebar.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + '/setup-builder');
  const clear = page.getByRole('button', { name: 'Start over — clear all' });
  await clear.click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  assert.equal(await page.locator('.studio-summary-item').count(), 6,
    'Cancelling clear must retain every selected component');
  await clear.click();
  await page.getByText('Remove every selected item?').waitFor();
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await page.getByText('Choose a model to start.').waitFor();
  assert.equal(await page.locator('.studio-summary-item').count(), 0);
  assert.equal(await page.locator('.studio-progress-track').getAttribute('aria-valuenow'), '0');
  assert.equal((await page.locator('.studio-grand-total strong').textContent())?.trim(), '$0');
  assert.equal(await page.locator('.studio-add-cart').isDisabled(), true);
  assert.equal(await clear.isDisabled(), true);
  // After clearing, the out-in image transition removes the previous model asynchronously.
  await page.locator('.focused-product-image').waitFor({ state: 'detached' });
  assert.equal(await page.locator('.focused-product-image').count(), 0);
  assert.equal(new URL(page.url()).search, '', 'Shared-link selections should be cleared too');
  assert.equal(await page.evaluate(() => localStorage.getItem('dropzone-setup-builder-v1')), '{}');
  await page.reload();
  await page.getByText('Choose a model to start.').waitFor();
  assert.equal(await page.locator('.studio-summary-item').count(), 0,
    'Empty setup must survive reload without reloading demo data');
  await page.getByRole('button', { name: 'Velocity 24 FHD' }).click();
  assert.equal(await page.locator('.studio-summary-item').count(), 1);
  assert.equal((await page.locator('.studio-grand-total strong').textContent())?.trim(), '$189');
  await page.getByRole('button', { name: 'Restore default setup' }).click();
  assert.equal(await page.locator('.studio-summary-item').count(), 6);

  assert.deepEqual(pageErrors, []);
  console.log('PASS: focus-only hero, category/model switching, specs, saving, compatibility, cart, languages, mobile, reduced-motion');
} finally {
  await browser?.close();
  server.kill();
}
