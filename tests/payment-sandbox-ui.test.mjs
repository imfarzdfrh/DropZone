import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read=path=>readFileSync(path,'utf8')
test('simulation controls are isolated from the public checkout',()=>{
  const confirmation=read('app/pages/sandbox/operational-confirmation/[id].vue')
  const checkout=read('app/pages/checkout.vue')
  assert.match(confirmation,/OperationalPaymentSimulation/)
  assert.match(confirmation,/order\.hold_valid && remaining>0/)
  assert.match(confirmation,/\['localhost','127\.0\.0\.1','\[::1\]'\]/)
  assert.doesNotMatch(checkout,/OperationalPaymentSimulation|payment-simulation|payment-intent/)
})
test('simulation UI uses authoritative recovery and preserves retry keys',()=>{
  const ui=read('app/components/commerce/OperationalPaymentSimulation.vue')
  assert.match(ui,/endpoint\('payment-simulation'\)/)
  assert.match(ui,/retryIntent\.value\?\?=/)
  assert.match(ui,/retryResult\.value\?\?=/)
  assert.match(ui,/response\.data\.payment_verified!==false/)
  assert.match(ui,/active!==generation/)
})
test('refund UI is administrator-local and validates string amounts and remaining balance',()=>{
  const ui=read('app/pages/admin/orders/simulated-refunds/[id].vue')
  assert.match(ui,/middleware:\['commerce-admin'\]/)
  assert.match(ui,/\['localhost','127\.0\.0\.1','\[::1\]'\]/)
  assert.match(ui,/BigInt\(value\)<=BigInt\(balance\)/)
  assert.match(ui,/expected_remaining_toman:current\.simulated_remaining_toman/)
  assert.match(ui,/body:pending\.value/)
  assert.match(ui,/data\.payment_verified!==false/)
})
