import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8')

test('order history requires authenticated customer and isolates every DB query', () => {
  const endpoint = read('server/api/v1/customer/orders/index.get.ts')
  assert.match(endpoint, /requireAuthEnabled\(\)/)
  assert.match(endpoint, /requireCustomer\(event, sql\)/)
  assert.match(endpoint, /authNoStore\(event\)/)
  assert.equal((endpoint.match(/customer_id = \$\{customer\.id\}::uuid/g) || []).length, 2)
  assert.doesNotMatch(endpoint, /INSERT INTO commerce_orders|UPDATE commerce_orders/)
  assert.match(endpoint, /checkoutEnabled: false/)
})

test('client never confuses failures or prior-account data with empty orders', () => {
  const client = read('app/composables/useCustomerOrders.ts')
  assert.match(client, /generation\.value !== version/)
  assert.match(client, /account\.user\.value\?\.id !== id/)
  assert.match(client, /response\.value = null \/\/ Never show/)
  assert.doesNotMatch(client, /localStorage|sessionStorage/)
  const dashboard = read('app/pages/account/index.vue')
  assert.match(dashboard, /page && page !== 1/, 'Dashboard must restore the newest order page')
  assert.match(dashboard, /orders\.loading/, 'Dashboard must handle in-flight older page requests')
})

test('order details expose reliable keyboard controls and responsive layout', () => {
  const page = read('app/pages/account/orders.vue')
  const card = read('app/components/account/CustomerOrderCard.vue')
  assert.match(page, /:expanded="expandedOrder === order\.id"/)
  assert.match(page, /@toggle="toggleDetails"/)
  assert.match(card, /:aria-expanded="expanded"/)
  assert.match(card, /:aria-controls="'dz-order-details-' \+ order\.id"/)
  assert.match(card, /v-show="expanded"/)
  assert.match(page, /:aria-busy="orders\.loading\.value"/)
  assert.match(card, /timeZone: 'UTC'/)
  assert.match(card, /\.dz-orders-v2-line \{ flex-wrap: wrap; \}/)
})
