import assert from 'node:assert/strict'
import test from 'node:test'
import { buildFulfillmentPlan,normalizeFulfillmentKind } from '../server/utils/fulfillment-plan.ts'

const context={status:'pending_payment',simulation_outcome:null,shipping_snapshot:false,shipping_address_present:false,
  actual_payment_record:false,existing_shipment:false,owner_matches:true}
const digital={sku:'CI-DIGITAL',title:'Synthetic digital',quantity:2,kind:'digital'}
const physical={sku:'CI-PHYSICAL',title:'Synthetic physical',quantity:3,kind:'physical'}
test('mixed orders group units without authorizing delivery',()=>{
  const plan=buildFulfillmentPlan([digital,physical],{...context,shipping_snapshot:true,shipping_address_present:true,simulation_outcome:'simulated_success'})
  assert.deepEqual(plan.groups.map(group=>group.units),[2,3,0])
  assert.deepEqual(plan.issues,[])
  assert.equal(plan.stage,'awaiting_verified_payment')
  assert.equal(plan.payment_verified,false)
  assert.equal(plan.digital_delivery_enabled,false)
  assert.equal(plan.physical_dispatch_enabled,false)
})
test('historical unknown kinds are not inferred from the live catalog',()=>{
  assert.equal(normalizeFulfillmentKind(null),'unknown')
  assert.equal(normalizeFulfillmentKind('unrecognized'),'unknown')
  const plan=buildFulfillmentPlan([{...digital,kind:'unknown'}],context)
  assert.equal(plan.stage,'needs_review')
  assert.ok(plan.issues.includes('unknown_item_kind'))
})
test('missing shipment snapshot and inconsistent records require manual review',()=>{
  const plan=buildFulfillmentPlan([physical],{...context,actual_payment_record:true,existing_shipment:true,owner_matches:false})
  assert.equal(plan.stage,'needs_review')
  for(const issue of ['missing_shipping_snapshot','unexpected_payment_record','unexpected_shipment','owner_mismatch'])
    assert.ok(plan.issues.includes(issue))
  assert.equal(plan.live_fulfillment_enabled,false)
})
test('cancelled orders remain cancelled even after successful simulation',()=>{
  const plan=buildFulfillmentPlan([digital],{...context,status:'cancelled',simulation_outcome:'simulated_success'})
  assert.equal(plan.stage,'cancelled')
  assert.equal(plan.live_fulfillment_enabled,false)
})
