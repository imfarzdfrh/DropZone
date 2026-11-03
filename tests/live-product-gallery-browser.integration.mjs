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
  assert.deepEqual(errors, [])
  console.log('PASS: real model gallery renders 6 media files, arrow and keyboard navigation, thumbnail paging, lightbox and mobile swipe.')
} finally {
  if (browser) await browser.close()
  server?.kill('SIGTERM')
  await sql.end({ timeout: 1 })
  await rm(folder, { recursive: true, force: true })
}
