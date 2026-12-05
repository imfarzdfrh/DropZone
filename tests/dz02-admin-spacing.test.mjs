import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
const css = readFileSync(new URL('../app/assets/css/dropzone-admin.css', import.meta.url), 'utf8')

test('admin layout separates fields and cards while preserving narrow-screen table scroll', () => {
  assert.match(css, /\.dzadmin-form-grid \{[^}]*gap:24px;/)
  assert.match(css, /\.dzadmin-grid \{[^}]*gap:20px;/)
  assert.match(css, /\.dzadmin-table-wrap \{[^}]*min-width:0;max-width:100%;overflow-x:auto;/)
  assert.match(css, /\.dzadmin-table \{[^}]*min-width:700px;/)
  assert.match(css, /\.dzadmin-nav \{flex-direction:row;overflow:auto;gap:10px;\}/)
  assert.match(css, /\.dzadmin-form-grid,\.dzadmin-columns \{grid-template-columns:1fr;\}/)
  assert.match(css, /\.dzadmin-form-grid,\.dzadmin-columns \{gap:20px;\}/)
  assert.match(css, /minmax\(min\(100%,174px\),1fr\)/)
})
