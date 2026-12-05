import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const manifest = JSON.parse(read('docs/performance/DZ-01-static-artwork-manifest.json'))

test('static WebP variants are valid committed RIFF files, smaller than the original and hash-matched', () => {
  assert.equal(manifest.length, 8)
  for (const asset of manifest) {
    const bytes = read(asset.target)
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF')
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP')
    assert.equal(bytes.length, asset.after_bytes)
    assert.ok(bytes.length < asset.before_bytes)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.target_sha256)
    assert.equal(createHash('sha256').update(read(asset.source)).digest('hex'), asset.source_sha256)
  }
  assert.ok(manifest.reduce((sum, item) => sum + item.after_bytes, 0) < 600_000)
})

test('home categories, cart artwork and auth background use the optimized assets', () => {
  const home = read('app/pages/index.vue').toString()
  for (const asset of manifest.filter(item => item.target.includes('/home/'))) {
    assert.ok(home.includes(asset.target.slice(6)))
    assert.ok(!home.includes(asset.source.slice(6)))
  }
  for (const path of ['app/pages/cart.vue', 'app/components/commerce/CommerceCart.vue']) {
    const source = read(path).toString()
    assert.match(source, /<CartHeroArtwork class="dzc(?:x)?-hero-image"\s*\/>/)
  }
  const artwork = read('app/components/CartHeroArtwork.vue').toString()
  assert.match(artwork, /const primary = '\/images\/cart\/cart-showcase\.webp'/)
  assert.match(artwork, /width="960"\s+height="960"/)
  assert.match(read('app/assets/css/main.css').toString(), /url\('\/images\/auth\/gaming-bg\.webp'\)/)
})
