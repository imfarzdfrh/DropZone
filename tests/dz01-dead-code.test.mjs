import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = fileURLToPath(new URL('../', import.meta.url))
const retired = [
  'app/components/setup/SetupStudioScene.vue',
  'app/components/AccountSectionPage.vue',
  'app/utils/catalogImages.ts',
]
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  })
}

test('retired frontend modules are absent and no runtime source references them', () => {
  for (const path of retired) assert.equal(existsSync(join(root, path)), false, path)
  const sources = ['app', 'server', 'scripts'].flatMap(dir => walk(join(root, dir)))
    .concat(join(root, 'nuxt.config.ts'))
    .filter(path => /\.(vue|[cm]?[jt]sx?|css|json|html)$/.test(path))
  const retiredNames = /\b(?:SetupStudioScene|setup-studio-scene|AccountSectionPage|account-section-page|catalogImages|catalogFallbackImage|analyzeSetup)\b/
  for (const path of sources) assert.doesNotMatch(readFileSync(path, 'utf8'), retiredNames, path)
})

test('old scene CSS is removed without losing current reduced-motion rules or product showcase', () => {
  const css = readFileSync(join(root, 'app/assets/css/setup-studio.css'), 'utf8')
  const page = readFileSync(join(root, 'app/pages/setup-builder.vue'), 'utf8')
  assert.doesNotMatch(css, /\.studio-(?:scene|hotspot)\b|studio-fan-spin|studio-hotspot-pulse/)
  assert.match(css, /\.studio-product-tile,\.studio-category-grid button,\.studio-save-btn \{ transition: none !important; \}/)
  assert.match(page, /<SetupProductShowcase/)
  assert.match(page, /evaluateSetup\(selection\.value, allParts\.value\)/)
})
