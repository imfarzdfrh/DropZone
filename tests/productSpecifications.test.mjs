import test from 'node:test'
import assert from 'node:assert/strict'
import { collectSpecifications } from '../app/utils/productSpecifications.ts'

test('empty or unused rows do not block publishing', () => {
  assert.deepEqual(collectSpecifications([{ key: '', value: '' }]), { data: {}, error: null })
})
test('monitor spec fields become a valid JSON object without manual JSON syntax', () => {
  assert.deepEqual(collectSpecifications([
    { key: 'refreshRateHz', value: '180' },
    { key: 'resolution', value: '1920x1080' },
  ]), { data: { refreshRateHz: '180', resolution: '1920x1080' }, error: null })
})
test('incomplete, duplicate, and dangerous property names are rejected', () => {
  for (const rows of [
    [{ key: '', value: '180' }],
    [{ key: 'resolution', value: '' }],
    [{ key: 'resolution', value: '1080p' }, { key: 'resolution', value: '1440p' }],
    [{ key: '__proto__', value: 'bad' }],
    [{ key: 'bad.key', value: 'bad' }],
  ]) assert.ok(collectSpecifications(rows).error)
})
