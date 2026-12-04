import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { customerOrderStatusText, formatCustomerOrderAmount } from '../app/utils/customerOrderDisplay.ts'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('shared customer order display preserves bilingual statuses and exact integer amounts', () => {
  assert.equal(customerOrderStatusText('pending_payment', 'en'), 'Awaiting payment')
  assert.equal(customerOrderStatusText('delivered', 'fa'), 'تحویل‌شده')
  assert.equal(customerOrderStatusText('constructor', 'en'), 'Unknown')
  assert.equal(customerOrderStatusText('unknown', 'fa'), 'نامشخص')
  assert.equal(formatCustomerOrderAmount('9007199254740993000', 'en'), '9,007,199,254,740,993,000')
  assert.equal(formatCustomerOrderAmount('invalid', 'en'), '—')
  for (const path of ['app/pages/account/index.vue', 'app/components/account/CustomerOrderCard.vue']) {
    assert.match(read(path), /formatCustomerOrderAmount/)
    assert.match(read(path), /customerOrderStatusText/)
  }
})

test('customer order component is read-only and page owns expanded order and pagination', () => {
  const page = read('app/pages/account/orders.vue')
  const card = read('app/components/account/CustomerOrderCard.vue')
  assert.match(page, /function toggleDetails\(id: string\)/)
  assert.match(page, /watch\(\(\) => orders\.data\.value\?\.pagination\.page/)
  assert.match(card, /emit\('toggle', order\.id\)/)
  assert.match(card, /order\.status === 'pending_payment'/)
  assert.match(card, /Payment has not been confirmed/)
  assert.doesNotMatch(card, /useCustomerOrders\(|useAccount\(|localStorage|api\.fetch\(/)
})

test('admin approval display stays passive; editor owns review confirmation and API', () => {
  const page = read('app/pages/admin/products/[id].vue')
  const status = read('app/components/admin/AdminProductApprovalStatus.vue')
  assert.match(page, /middleware: \['commerce-admin'\]/)
  assert.match(page, /<AdminProductApprovalStatus :approval="approval" \/>/)
  assert.match(page, /window\.confirm/)
  assert.match(page, /fingerprint: approval\.value\.fingerprint/)
  assert.match(page, /!approval\.ready_for_review/)
  assert.match(page, /!approvalForm\.fulfillment_confirmed/)
  assert.match(status, /approval\.checks\.priced_and_available_variant/)
  assert.match(status, /approval\.status === 'stale'/)
  assert.doesNotMatch(status, /api\.fetch|useCommerceApi|@click|<button|<input/)
})
