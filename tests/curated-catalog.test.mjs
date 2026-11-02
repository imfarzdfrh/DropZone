import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const seed = readFileSync(join(here, '..', 'server/db/seeds/002_curated_gaming_catalog.sql'), 'utf8')
const rowPattern = /^\s*\('([a-z0-9-]+)', '(consoles|monitors|computers|peripherals|games|digital|furniture|vr)', '([a-z0-9-]+)', '([^']+)', '([^']+)'\),?$/gm
const rows = [...seed.matchAll(rowPattern)]

test('curated starter catalogue contains 122 distinct real-model listings', () => {
  assert.equal(rows.length, 122)
  assert.equal(new Set(rows.map((match) => match[1])).size, 122)
  assert.equal(new Set(rows.map((match) => match[2])).size, 8)
  for (const match of rows) {
    assert.ok(match[1].length <= 120)
    assert.ok(match[4].trim())
    assert.ok(match[5].trim())
  }
})

test('important real-model names are present', () => {
  for (const slug of [
    'sony-playstation-5-pro',
    'sony-playstation-4-slim',
    'microsoft-xbox-series-x-1tb',
    'nintendo-nintendo-switch-2',
    'asus-rog-swift-pg32ucdm',
    'nvidia-geforce-rtx-5080-graphics-card',
  ]) {
    assert.ok(rows.some((row) => row[1] === slug), 'Missing ' + slug)
  }
})

test('seed never deletes existing records or invents inventory or prices', () => {
  assert.match(seed, /ON CONFLICT \(slug\) DO NOTHING/)
  assert.match(seed, /ON CONFLICT \(sku\) DO NOTHING/)
  assert.match(seed, /'active', '\{\}'::jsonb/)
  assert.match(seed, /'مدل پایه \(نیازمند تأیید قیمت و موجودی\)', 0, 0, true/)
  assert.doesNotMatch(seed, /\b(?:DELETE\s+FROM|TRUNCATE\s+TABLE|UPDATE\s+commerce_products)\b/i)
})
