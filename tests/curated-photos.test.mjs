import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const data = JSON.parse(readFileSync(join(root, 'app/data/curatedProductPhotos.json'), 'utf8'))
const sql = readFileSync(join(root, 'server/db/seeds/003_curated_product_photos.sql'), 'utf8')
const products = readFileSync(join(root, 'server/db/seeds/002_curated_gaming_catalog.sql'), 'utf8')

test('all curated images are model-matched and have a source record', () => {
  assert.equal(data.length, 15)
  assert.equal(new Set(data.map(item => item.slug)).size, data.length)
  for (const photo of data) {
    assert.match(photo.url, /^https:\/\//)
    assert.match(photo.source, /^https:\/\//)
    assert.ok(photo.author)
    assert.ok(products.includes("'" + photo.slug + "'"))
    assert.ok(sql.includes("'" + photo.slug + "'"))
  }
})

test('Commons photos declare reuse license and source links', () => {
  for (const photo of data.filter(item => item.provider === 'Wikimedia Commons')) {
    assert.match(photo.license, /^(CC(?:0| )|Public Domain)/)
    assert.match(photo.licenseUrl, /^https:\/\/creativecommons\.org\//)
  }
})

test('photo database import preserves existing admin image', () => {
  assert.match(sql, /p\.image_url IS NULL/)
  assert.match(sql, /p\.image_urls IS NULL OR p\.image_urls = '\[\]'::jsonb/)
  assert.doesNotMatch(sql, /DELETE\s+FROM|TRUNCATE\s+TABLE/i)
})
