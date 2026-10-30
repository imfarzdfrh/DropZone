// Production Nitro smoke: only real HTTPS + explicit opt-in can expose search indexing.
// The live scenario has NO database or payment service and must not create orders.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
async function scenario(port, { live, site, indexEnabled }) {
  const base = 'http://127.0.0.1:' + port
  const processServer = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env, PORT: String(port), HOST: '127.0.0.1',
      DATABASE_URL: '', CUSTOMER_AUTH_ENABLED: 'false',
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: String(live),
      NUXT_PUBLIC_SITE_URL: site,
      NUXT_PUBLIC_SEO_INDEX_ENABLED: String(indexEnabled),
    },
    stdio: 'ignore',
  })
  try {
    let ready = false
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(base + '/robots.txt')).ok) { ready = true; break } } catch { /* booting */ }
      await sleep(200)
    }
    assert.ok(ready, 'Nitro server did not start')
    return {
      home: await (await fetch(base + '/')).text(),
      shop: await (await fetch(base + '/shop')).text(),
      filtered: await (await fetch(base + '/shop?search=demo')).text(),
      robots: await (await fetch(base + '/robots.txt')).text(),
    }
  } finally {
    processServer.kill('SIGTERM')
  }
}
const metaRobots = html => {
  const match = html.match(/<meta[^>]+name="robots"[^>]+>/i)
  return match?.[0] || ''
}
const canonical = html => {
  const match = html.match(/<link[^>]+rel="canonical"[^>]+>/i)
  return match?.[0] || ''
}
const preview = await scenario(3158, {
  live: false, site: 'https://dropzone.example', indexEnabled: true,
})
assert.match(metaRobots(preview.home), /noindex,follow/)
assert.match(metaRobots(preview.shop), /noindex,follow/)
assert.equal(canonical(preview.home), '')
assert.equal(canonical(preview.shop), '')
assert.match(preview.robots, /Disallow: \/account/)
assert.match(preview.robots, /Disallow: \/api\//)

const locked = await scenario(3159, {
  live: true, site: 'https://shop.dropzone.com', indexEnabled: false,
})
assert.match(metaRobots(locked.home), /noindex,follow/)
assert.match(metaRobots(locked.shop), /noindex,follow/)
assert.match(canonical(locked.home), /https:\/\/shop\.dropzone\.com\//)
assert.match(canonical(locked.shop), /https:\/\/shop\.dropzone\.com\/shop/)

const approved = await scenario(3160, {
  live: true, site: 'https://shop.dropzone.com', indexEnabled: true,
})
assert.match(metaRobots(approved.home), /index,follow/)
assert.match(metaRobots(approved.shop), /index,follow/)
assert.match(metaRobots(approved.filtered), /noindex,follow/)
assert.equal(canonical(approved.filtered), '')
console.log('PASS: storefront preview, launch SEO opt-in, canonical URL and faceted noindex.')
