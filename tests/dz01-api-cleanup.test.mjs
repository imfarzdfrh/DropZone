import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('homepage owns one public catalog snapshot and preserves explicit demo gating', () => {
  const page = read('app/pages/index.vue')
  assert.equal([...page.matchAll(/useFetch<CommerceProductsResponse>/g)].length, 1)
  assert.match(page, /immediate: commerceEnabled/)
  assert.match(page, /dedupe: 'defer'/)
  assert.equal([...page.matchAll(/:data="homeProducts"/g)].length, 2)
  assert.equal([...page.matchAll(/@refresh="refreshHomeProducts\(\)"/g)].length, 2)
  for (const path of ['app/components/HomeProductSpotlight.vue', 'app/components/commerce/CommerceHome.vue']) {
    assert.doesNotMatch(read(path), /useFetch\(/)
    assert.match(read(path), /emit\('refresh'\)/)
  }
})

test('catalog starts independent reads before awaiting results', () => {
  const source = read('app/components/commerce/CommerceCatalog.vue')
  assert.match(source, /const productsRequest = useFetch/)
  assert.match(source, /const categoriesRequest = useFetch/)
  assert.match(source, /const brandsRequest = useFetch/)
  assert.match(source, /await Promise\.all\(\[productsRequest, categoriesRequest, brandsRequest\]\)/)
})

test('cart coalesces successful initial reads without skipping explicit revalidation', () => {
  const source = read('app/composables/useCommerceCart.ts')
  assert.match(source, /await acquire\(\)\s*\/\/[\s\S]*?if \(initialOnly && initialized\.value\) \{\s*busy\.value = false\s*return cart\.value/)
  assert.match(source, /function refresh\(\) \{\s*return readCart\(false\)/)
  assert.match(source, /!initialized\.value\) void readCart\(true\)/)
  assert.match(source, /if \(requestRevision !== revision\.value\) return null/)
  assert.match(source, /function invalidate\(\) \{\s*revision\.value \+= 1\s*cart\.value = null\s*initialized\.value = false/)
})
