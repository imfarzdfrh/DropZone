import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('indexing requires explicit consent, live catalog and a verified origin', () => {
  const policy = read('app/utils/storefrontSeo.ts')
  const config = read('nuxt.config.ts')
  const home = read('app/pages/index.vue')
  const shop = read('app/pages/shop.vue')
  assert.match(policy, /String\(options\.seoIndexEnabled\) === 'true'/)
  assert.match(policy, /options\.liveCatalog && !options\.faceted/)
  assert.match(policy, /parsed\.protocol !== 'https:'/)
  assert.match(policy, /host\.endsWith\('\.example'\)/)
  assert.match(config, /seoIndexEnabled: false/)
  assert.match(home, /robots: indexable \? 'index,follow' : 'noindex,follow'/)
  assert.match(shop, /robots: \(\) => indexable\.value \? 'index,follow' : 'noindex,follow'/)
  assert.match(shop, /Object\.keys\(route\.query\)\.length > 0/)
  assert.doesNotMatch(home, /https:\/\/your-verified-domain\.example/)
})

test('private routes are excluded from robots.txt', () => {
  const robots = read('public/robots.txt')
  for (const entry of ['/admin', '/account', '/cart', '/checkout', '/login', '/signup', '/api/']) {
    assert.ok(robots.includes('Disallow: ' + entry), 'Missing crawler exclusion for ' + entry)
  }
  assert.doesNotMatch(robots, /Sitemap:\s*https?:\/\//)
})

test('production devtools disabled and decorative assets do not compete for priority', () => {
  const config = read('nuxt.config.ts')
  const home = read('app/pages/index.vue')
  assert.match(config, /enabled: process\.env\.NODE_ENV !== 'production'/)
  assert.equal((home.match(/fetchpriority="high"/g) || []).length, 1)
  assert.match(home, /dz-showcase-pc/)
  assert.match(home, /loading="lazy"/)
  for (const p of ['app/components/ProductCard.vue',
    'app/components/commerce/CommerceProductCard.vue',
    'app/components/commerce/CommerceDealCard.vue']) {
    assert.match(read(p), /loading="lazy"[^>]*decoding="async"/, p)
  }
})

test('IP-literal origins are rejected so previews can never be indexed', async () => {
  const { verifiedStorefrontOrigin } = await import('../app/utils/storefrontSeo.ts')
  for (const value of [
    'https://10.0.0.1/',
    'https://192.168.1.10/',
    'https://255.255.255.255/',
    'http://93.184.216.34/',
  ]) {
    assert.equal(verifiedStorefrontOrigin(value), '', value + ' must not be a verified origin')
  }
  // A real domain, including a domain that starts with digits, stays valid.
  assert.equal(verifiedStorefrontOrigin('https://dropzone.ir/'), 'https://dropzone.ir')
  assert.equal(verifiedStorefrontOrigin('https://9lives.gg/'), 'https://9lives.gg')
})
