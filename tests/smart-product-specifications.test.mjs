import test from 'node:test'
import assert from 'node:assert/strict'
import { getSpecificationTemplate } from '../app/utils/specificationTemplates.ts'
import { collectSpecifications, rowsFromSpecifications } from '../app/utils/productSpecifications.ts'

test('monitor categories select refresh rate/resolution without hardcoding database IDs', () => {
  for (const slug of ['gaming-monitors', 'monitors', 'gaming-monitor-27']) {
    const schema = getSpecificationTemplate(slug)
    assert.equal(schema?.id, 'monitor')
    assert.ok(schema.fields.some((field) => field.key === 'refreshRateHz'))
    assert.ok(schema.fields.some((field) => field.key === 'resolution'))
  }
  assert.equal(getSpecificationTemplate('my-special', 'مانیتور گیمینگ')?.id, 'monitor')
})
test('graphics cards, CPUs and peripherals show relevant independent fields', () => {
  assert.equal(getSpecificationTemplate('graphics-cards')?.id, 'gpu')
  assert.equal(getSpecificationTemplate('gpu')?.fields.find((f) => f.key === 'vramGB')?.unit, 'GB')
  assert.equal(getSpecificationTemplate('processors')?.id, 'cpu')
  assert.equal(getSpecificationTemplate('keyboards')?.id, 'keyboard')
  assert.equal(getSpecificationTemplate('mice')?.id, 'mouse')
  assert.equal(getSpecificationTemplate('pc-cases')?.id, 'case')
  assert.equal(getSpecificationTemplate('ssd')?.id, 'storage')
  assert.equal(getSpecificationTemplate('headsets')?.id, 'headset')
  assert.equal(getSpecificationTemplate('motherboards')?.id, 'motherboard')
  assert.equal(getSpecificationTemplate('ram')?.id, 'ram')
})
test('accessory categories and custom categories do not inherit unrelated fields', () => {
  assert.equal(getSpecificationTemplate('monitor-accessories', 'لوازم جانبی مانیتور'), null)
  assert.equal(getSpecificationTemplate('general-gaming-items'), null)
  assert.equal(getSpecificationTemplate('gift-cards'), null)
})
test('existing number/boolean/null values survive edit-to-save without losing types', () => {
  const oldRecord = { refreshRateHz: 180, adaptiveSync: true, color: 'Black', legacyFlag: null }
  const rows = rowsFromSpecifications(oldRecord)
  assert.deepEqual(collectSpecifications(rows), { data: oldRecord, error: null })
})
test('switching suggested template never drops previously entered fields', () => {
  const rows = [
    { key: 'refreshRateHz', value: '180' },
    { key: 'chipset', value: 'RTX 4070 SUPER' },
    { key: 'customFeature', value: 'Yes' },
  ]
  assert.equal(getSpecificationTemplate('graphics-cards')?.id, 'gpu')
  assert.equal(getSpecificationTemplate('gaming-monitors')?.id, 'monitor')
  assert.deepEqual(collectSpecifications(rows).data, {
    refreshRateHz: '180', chipset: 'RTX 4070 SUPER', customFeature: 'Yes',
  })
})
test('35-row cap, key collision and unexpected structures are safely rejected', () => {
  const tooMany = Array.from({ length: 36 }, (_, i) => ({ key: 'name' + i, value: 'sample' }))
  assert.match(collectSpecifications(tooMany).error, /۳۵/)
  assert.ok(collectSpecifications([{ key: 'chipset', value: 'a' }, { key: 'chipset', value: 'b' }]).error)
  assert.ok(collectSpecifications([{ key: '__proto__', value: 'bad' }]).error)
  assert.ok(collectSpecifications([{ key: 'incomplete', value: '' }]).error)
  assert.deepEqual(collectSpecifications([]), { data: {}, error: null })
})
