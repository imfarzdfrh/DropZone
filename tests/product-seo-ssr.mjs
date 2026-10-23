// Production SSR smoke for the localized demo product pages (no browser dependency).
// Run after npm run build. Never connects to live PostgreSQL.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'

const port = 3118
const base = 'http://127.0.0.1:' + port
const slug = 'forge-gaming-desktop-109'
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(port),
    HOST: '127.0.0.1',
    DATABASE_URL: '',
    NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED: 'false',
    NUXT_PUBLIC_SITE_URL: 'https://dropzone.example',
  },
  stdio: 'ignore',
})
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
try {
  let ready = false
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(base + '/shop')).ok) { ready = true; break }
    } catch { /* booting */ }
    await sleep(150)
  }
  assert.ok(ready, 'Production server did not start')
  const english = await fetch(base + '/product/' + slug)
  assert.equal(english.status, 200)
  const html = await english.text()
  assert.match(html, /Forge Gaming Desktop/)
  assert.match(html, /noindex,follow/)
  assert.match(html, /rel="canonical"/)
  assert.match(html, /application\/ld\+json/)
  assert.match(html, /hreflang="fa"/)
  const persian = await fetch(base + '/fa/product/' + slug)
  assert.equal(persian.status, 200)
  const faHtml = await persian.text()
  assert.match(faHtml, /lang="fa"/)
  assert.match(faHtml, /مشخصات فنی/)
  assert.equal((await fetch(base + '/product/missing-99999')).status, 404)
  console.log('SSR product SEO smoke passed (English, Persian, JSON-LD, canonical, hreflang, 404).')
} finally {
  server.kill('SIGTERM')
}
