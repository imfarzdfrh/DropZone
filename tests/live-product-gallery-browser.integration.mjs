// Real browser regression for the PostgreSQL-backed gallery.
// Runs only against GitHub CI's disposable /dropzone_ci database.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import postgres from 'postgres'

const connection = process.env.DROPZONE_TEST_DATABASE_URL
if (!connection || new URL(connection).pathname !== '/dropzone_ci') {
  throw new Error('The product gallery browser test only runs on disposable /dropzone_ci PostgreSQL')
}

const sql = postgres(connection, { max: 1, prepare: false })
const port = 3138
const base = 'http://127.0.0.1:' + port
const folder = await mkdtemp(join(tmpdir(), 'dz-gallery-media-'))
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/t3QAAAAASUVORK5CYII=', 'base64')
const images = []
let server
let browser
async function waitForImage(page, src) {
  await page.waitForFunction(url =>
    document.querySelector('.dz-gallery-product-image')?.getAttribute('src') === url,
  src, { timeout: 5000 })
}
try {
  await sql.unsafe(readFileSync('server/db/migrations/001_commerce_foundation.sql', 'utf8'))
  await sql.unsafe(readFileSync('server/db/migrations/003_product_media_gallery.sql', 'utf8'))

  for (let i = 0; i < 6; i++) {
    const name = randomUUID() + '.png'
    await writeFile(join(folder, name), png)
    images.push('/api/v1/product-media/' + name)
  }
  const [category] = await sql`
    INSERT INTO commerce_categories (slug, name_fa, name_en)
    VALUES ('gallery-ci-models', 'دسته تست گالری', 'Gallery CI models')
    ON CONFLICT (slug) DO UPDATE SET name_fa = EXCLUDED.name_fa
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_products (
      slug, category_id, title_fa, title_en, kind, status, image_url, image_urls
    ) VALUES (
      'gallery-ci-six-photos', ${category.id}::uuid,
      'محصول نمونه گالری', 'Gallery CI Six Images', 'physical', 'active',
      ${images[0]}, ${sql.json(images)}
    )
    ON CONFLICT (slug) DO UPDATE SET
      image_url = EXCLUDED.image_url,
      image_urls = EXCLUDED.image_urls,
      status = 'active',
      updated_at = now()
  `

  await sql`
    INSERT INTO commerce_products (
      slug, category_id, title_fa, title_en, kind, status, image_url, image_urls
    ) VALUES (
      'gallery-ci-single-photo', ${category.id}::uuid,
      'محصول تک تصویری', 'Single Photo Product', 'physical', 'active',
      ${images[0]}, ${sql.json([images[0]])}
    )
    ON CONFLICT (slug) DO UPDATE SET
      image_url = EXCLUDED.image_url,
      image_urls = EXCLUDED.image_urls,
      status = 'active',
      updated_at = now()
  `


  // A two-photo model previously stretched both thumbnails across the entire row.
  await sql`
    INSERT INTO commerce_products (
      slug, category_id, title_fa, title_en, kind, status, image_url, image_urls
    ) VALUES (
      'gallery-ci-two-photos', ${category.id}::uuid,
      'محصول دو تصویری', 'Two Photo Product', 'physical', 'active',
      ${images[0]}, ${sql.json(images.slice(0, 2))}
    )
    ON CONFLICT (slug) DO UPDATE SET
      image_url = EXCLUDED.image_url,
      image_urls = EXCLUDED.image_urls,
      status = 'active',
      updated_at = now()
  `

  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env, PORT: String(port), HOST: '127.0.0.1',
      DATABASE_URL: connection,
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'true',
      DROPZONE_UPLOAD_DIR: folder,
    }, stdio: 'ignore',
  })
  let running = false
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/api/v1/health/ready')).ok) { running = true; break }
    } catch { /* starting */ }
    await new Promise(resolve => setTimeout(resolve, 160))
  }
  assert.ok(running, 'Nuxt failed to start for the gallery browser test')

  browser = await chromium.launch({
    headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  })
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  desktop.on('pageerror', error => errors.push(error.message))
  await desktop.goto(base + '/products/gallery-ci-six-photos')
  await desktop.locator('.dz-gallery-stage').waitFor()
  await waitForImage(desktop, images[0])
  assert.equal(await desktop.locator('.dz-gallery-thumb').count(), 4)
  assert.equal(await desktop.locator('.dz-gallery-thumb[aria-pressed="true"]').count(), 1)

  await desktop.locator('.dz-gallery-next-button').click()
  await waitForImage(desktop, images[1])
  await desktop.locator('.dz-gallery-previous').click()
  await waitForImage(desktop, images[0])
  await desktop.locator('.dz-gallery-thumb').nth(3).click()
  await waitForImage(desktop, images[3])
  await desktop.locator('.dz-gallery-stage').focus()
  await desktop.keyboard.press('ArrowRight')
  await waitForImage(desktop, images[4])
  assert.equal(await desktop.locator('.dz-gallery-thumb').count(), 4)
  assert.equal(await desktop.locator('.dz-gallery-thumb[aria-pressed="true"]').count(), 1)
  await desktop.locator('.dz-gallery-rail-arrow').last().click()
  assert.equal(await desktop.locator('.dz-gallery-thumb').last().getAttribute('aria-label'),
    'Show image 6 Gallery CI Six Images')

  await desktop.locator('.dz-gallery-zoom').click()
  await desktop.locator('.dz-gallery-lightbox[open]').waitFor()

  // Modal regression: native dialog must cover the viewport and the image
  // must fill its central gallery column, not the 50px left arrow rail.
  const multiModal = await desktop.locator('.dz-gallery-lightbox[open]').evaluate(dialog => {
    const modal = dialog.getBoundingClientRect()
    const stage = dialog.querySelector('.dz-gallery-lightbox-inner').getBoundingClientRect()
    const image = dialog.querySelector('.dz-gallery-lightbox-image').getBoundingClientRect()
    const styles = getComputedStyle(dialog.querySelector('.dz-gallery-lightbox-image'))
    return { modalWidth: modal.width, modalHeight: modal.height,
      viewportWidth: innerWidth, viewportHeight: innerHeight,
      imageWidth: image.width, imageHeight: image.height,
      centerDelta: Math.abs((image.left + image.right) / 2 - (stage.left + stage.right) / 2),
      fit: styles.objectFit }
  })
  assert.ok(multiModal.modalWidth >= multiModal.viewportWidth - 2, 'Fullscreen dialog must span desktop viewport width')
  assert.ok(multiModal.modalHeight >= multiModal.viewportHeight - 2, 'Fullscreen dialog must span desktop viewport height')
  assert.ok(multiModal.imageWidth >= multiModal.modalWidth * .65, 'Enlarged image must fill center column on desktop')
  assert.ok(multiModal.imageHeight >= multiModal.modalHeight * .75, 'Enlarged image must fill modal height on desktop')
  assert.ok(multiModal.centerDelta < 3, 'Enlarged image must be horizontally centered')
  assert.equal(multiModal.fit, 'contain')
  await desktop.keyboard.press('Escape')
  await desktop.locator('.dz-gallery-lightbox[open]').waitFor({ state: 'hidden' })


  // Visual regression: thumbs must remain ~68px, not expand to half-page tiles.
  await desktop.goto(base + '/products/gallery-ci-two-photos')
  await desktop.locator('.dz-gallery-thumb').first().waitFor()
  assert.equal(await desktop.locator('.dz-gallery-thumb').count(), 2)
  const thumbMetrics = await desktop.locator('.dz-gallery-thumb').evaluateAll(els => {
    const rects = els.map(el => el.getBoundingClientRect())
    const stageRect = document.querySelector('.dz-gallery-stage').getBoundingClientRect()
    return {
      widths: rects.map(rect => rect.width),
      heights: rects.map(rect => rect.height),
      stageCenter: (stageRect.left + stageRect.right) / 2,
      thumbsCenter: (rects[0].left + rects[rects.length - 1].right) / 2,
    }
  })
  assert.ok(thumbMetrics.widths.every(width => width >= 60 && width <= 78),
    'Two-photo thumbnails must be compact, not stretch with the gallery width')
  assert.ok(thumbMetrics.heights.every(height => height >= 60 && height <= 78),
    'Two-photo thumbnail height must stay compact')
  assert.ok(Math.abs(thumbMetrics.thumbsCenter - thumbMetrics.stageCenter) < 3,
    'The compact thumbnails should be horizontally centered')

  // Regression for the user's screenshot: a one-photo product used to land
  // in the empty left-arrow rail, shrinking the photo to ~48px.
  await desktop.goto(base + '/products/gallery-ci-single-photo')
  await desktop.locator('.dz-gallery-product-image').waitFor()
  assert.equal(await desktop.locator('.dz-gallery-arrow').count(), 0)
  assert.equal(await desktop.locator('.dz-gallery-thumb').count(), 0)
  const desktopGeometry = await desktop.locator('.dz-gallery-stage').evaluate(stage => {
    const stageRect = stage.getBoundingClientRect()
    const frameRect = stage.querySelector('.dz-gallery-frame').getBoundingClientRect()
    const imgRect = stage.querySelector('.dz-gallery-product-image').getBoundingClientRect()
    return {
      stageWidth: stageRect.width,
      frameWidth: frameRect.width,
      imageWidth: imgRect.width,
      frameCenterOffset: Math.abs((frameRect.left + frameRect.right)/2 - (stageRect.left + stageRect.right)/2),
    }
  })
  assert.ok(desktopGeometry.frameWidth > desktopGeometry.stageWidth * .60,
    'Single-image gallery must use the full center column, not the 48px arrow rail')
  assert.ok(desktopGeometry.imageWidth > desktopGeometry.stageWidth * .55,
    'Single product image must fill its gallery stage rather than appear as a tiny thumbnail')
  assert.ok(desktopGeometry.frameCenterOffset < 2,
    'Single-image gallery must remain centered')

  await desktop.locator('.dz-gallery-zoom').click()
  await desktop.locator('.dz-gallery-lightbox[open]').waitFor()
  const singleModal = await desktop.locator('.dz-gallery-lightbox[open]').evaluate(dialog => {
    const root = dialog.getBoundingClientRect()
    const image = dialog.querySelector('.dz-gallery-lightbox-image').getBoundingClientRect()
    return {
      width: root.width, height: root.height,
      imageWidth: image.width, imageHeight: image.height,
      centerDelta: Math.abs((image.left + image.right) / 2 - (root.left + root.right) / 2),
    }
  })
  assert.equal(await desktop.locator('.dz-gallery-lightbox-nav').count(), 0)
  assert.ok(singleModal.imageWidth >= singleModal.width * .65, 'Single-photo fullscreen image must not land in empty left rail')
  assert.ok(singleModal.imageHeight >= singleModal.height * .75, 'Single-photo fullscreen image must be tall')
  assert.ok(singleModal.centerDelta < 3, 'Single-photo fullscreen image must be centered')
  await desktop.keyboard.press('Escape')
  await desktop.locator('.dz-gallery-lightbox[open]').waitFor({ state: 'hidden' })

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  mobile.on('pageerror', error => errors.push(error.message))
  await mobile.goto(base + '/products/gallery-ci-six-photos')
  await mobile.locator('.dz-gallery-stage').waitFor()
  await waitForImage(mobile, images[0])
  await mobile.locator('.dz-gallery-stage').evaluate(stage => {
    const from = new Touch({ identifier: 0, target: stage, clientX: 300, clientY: 220 })
    const to = new Touch({ identifier: 0, target: stage, clientX: 60, clientY: 224 })
    stage.dispatchEvent(new TouchEvent('touchstart', {
      bubbles: true, changedTouches: [from], touches: [from], targetTouches: [from],
    }))
    stage.dispatchEvent(new TouchEvent('touchend', {
      bubbles: true, changedTouches: [to], touches: [], targetTouches: [],
    }))
  })
  await waitForImage(mobile, images[1])
  const stageWidth = await mobile.locator('.dz-gallery-stage').evaluate(el => el.getBoundingClientRect().width)
  assert.ok(stageWidth <= 390, 'Mobile photo gallery must fit the viewport')

  await mobile.goto(base + '/products/gallery-ci-two-photos')
  await mobile.locator('.dz-gallery-thumb').first().waitFor()
  const mobileThumbSizes = await mobile.locator('.dz-gallery-thumb').evaluateAll(els => els.map(el => {
    const rect = el.getBoundingClientRect()
    return { width: rect.width, height: rect.height }
  }))
  assert.equal(mobileThumbSizes.length, 2)
  assert.ok(mobileThumbSizes.every(rect => rect.width >= 43 && rect.width <= 58 && rect.height <= 58),
    'Mobile thumbnail tiles must stay compact')

  await mobile.goto(base + '/products/gallery-ci-single-photo')
  await mobile.locator('.dz-gallery-product-image').waitFor()
  const mobileGeometry = await mobile.locator('.dz-gallery-stage').evaluate(stage => {
    const rect = stage.getBoundingClientRect()
    const image = stage.querySelector('.dz-gallery-product-image').getBoundingClientRect()
    return {
      stageWidth: rect.width,
      imageWidth: image.width,
      imageCenterOffset: Math.abs((image.left + image.right)/2 - (rect.left + rect.right)/2),
    }
  })
  assert.ok(mobileGeometry.imageWidth > mobileGeometry.stageWidth * .5,
    'Single product image must not shrink on mobile')
  assert.ok(mobileGeometry.imageCenterOffset < 2, 'Single product image must be centered on mobile')

  await mobile.locator('.dz-gallery-zoom').click()
  await mobile.locator('.dz-gallery-lightbox[open]').waitFor()
  const mobileModal = await mobile.locator('.dz-gallery-lightbox[open]').evaluate(dialog => {
    const box = dialog.getBoundingClientRect()
    const image = dialog.querySelector('.dz-gallery-lightbox-image').getBoundingClientRect()
    return {
      width: box.width, height: box.height, viewportWidth: innerWidth, viewportHeight: innerHeight,
      imageWidth: image.width,
      centerDelta: Math.abs((box.left + box.right) / 2 - (image.left + image.right) / 2),
    }
  })
  assert.ok(mobileModal.width >= mobileModal.viewportWidth - 2, 'Lightbox must cover mobile viewport width')
  assert.ok(mobileModal.height >= mobileModal.viewportHeight - 2, 'Lightbox must cover mobile viewport height')
  assert.ok(mobileModal.imageWidth >= mobileModal.width * .65, 'Mobile single-photo fullscreen image must be wide')
  assert.ok(mobileModal.centerDelta < 3, 'Mobile fullscreen photo must be centered')
  await mobile.locator('.dz-gallery-lightbox-close').click()
  await mobile.locator('.dz-gallery-lightbox[open]').waitFor({ state: 'hidden' })

  assert.deepEqual(errors, [])
  console.log('PASS: one and multi-photo viewport-filling fullscreen, centered images, close/Escape, desktop/mobile gallery navigation.')
} finally {
  if (browser) await browser.close()
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
  await rm(folder, { recursive: true, force: true })
}
