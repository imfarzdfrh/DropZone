// Operational order draft foundation — only the disposable /dropzone_ci database.
// No normal storefront order endpoint, gateway, payment, real shipping or fulfillment.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'
import { sweeperConfig, runSweeper } from '../scripts/order-sweeper-runner.mjs'

const connection=process.env.DROPZONE_TEST_DATABASE_URL
if (!connection || new URL(connection).pathname!=='/dropzone_ci')
  throw new Error('Operational order foundation tests require disposable /dropzone_ci')
const sql=postgres(connection,{ max:1, prepare:false, connect_timeout:5 })
const base='http://127.0.0.1:3194'
const oneToken='op_foundation_customer_one_ci'.padEnd(43,'x')
const twoToken='op_foundation_customer_two_ci'.padEnd(43,'y')
const adminToken='op_foundation_admin_ci'.padEnd(43,'z')
const unverifiedToken='op_foundation_unverified_ci'.padEnd(43,'a')
const cronSecret='ci_exclusive_internal_order_sweeper_secret_20261108'
const hash=value=>createHash('sha256').update(value).digest('hex')
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let server
function request(path,{ method='GET', cookie, body, origin=base,token }={}) {
  return fetch(base+path,{
    method,headers:{
      ...(cookie?{ Cookie:cookie }:{}),
      ...(token?{ Authorization:'Bearer '+token }:{}),
      ...(method==='POST'?{ Origin:origin,'Content-Type':'application/json' }:{})
    },
    ...(method==='POST'?{ body:JSON.stringify(body || {}) }:{})
  })
}
function cookie(token){return 'dz_customer_session='+token}
function order(customerToken,expected='480000',requestKey='operational_foundation_test_1',shipping){
  return request('/api/v1/sandbox/operational-drafts',{
    method:'POST',cookie:cookie(customerToken),body:{
      request_key:requestKey,expected_subtotal_toman:expected,...(shipping?{shipping}:{})
    }
  })
}
function cancel(customerToken,id,origin=base){
  return request('/api/v1/sandbox/operational-drafts/'+id+'/cancel',{
    method:'POST',cookie:cookie(customerToken),body:{},origin
  })
}

try {
  for(const name of [
    '001_commerce_foundation','002_commerce_admin','003_product_media_gallery',
    '004_live_carts','005_customer_auth','006_customer_recovery',
    '007_customer_profile','009_product_approval_audit',
    '011_operational_order_foundation','012_checkout_shipping_quotes','013_shipping_package_profiles',
    '014_operational_order_events','015_operational_order_shipping','016_operational_payment_intents','017_operational_payment_simulations','018_operational_payment_refunds','019_order_item_fulfillment_kind','020_fulfillment_rehearsal_events','021_digital_license_rehearsal','022_physical_shipment_rehearsal','023_physical_return_rehearsal','024_customer_rehearsal_notification_reads'
  ]) await sql.unsafe(readFileSync('server/db/migrations/'+name+'.sql','utf8'))

  const [category]=await sql`
    INSERT INTO commerce_categories (slug,name_fa)
    VALUES ('operational-foundation-ci','کالای دیجیتال آزمایشی') RETURNING id
  `
  const [product]=await sql`
    INSERT INTO commerce_products
      (category_id,slug,title_fa,kind,status,image_url,image_urls,specifications)
    VALUES (${category.id},'operational-foundation-game','محصول دیجیتال تست',
      'digital','active','https://example.test/model.jpg',
      '["https://example.test/model.jpg"]'::jsonb,
      '{"model":"CI-GAME-1"}'::jsonb)
    RETURNING id
  `
  const [variant]=await sql`
    INSERT INTO commerce_product_variants
      (product_id,sku,title,price_toman,stock_on_hand)
    VALUES (${product.id},'OP-FOUNDATION-CI','کد دیجیتال',240000,2)
    RETURNING id
  `
  const [physical]=await sql`
    INSERT INTO commerce_products
      (category_id,slug,title_fa,kind,status,image_url,specifications)
    VALUES (${category.id},'operational-foundation-physical','کالای فیزیکی تست',
      'physical','active','https://example.test/model2.jpg','{"size":"large"}'::jsonb)
    RETURNING id
  `
  const [physicalVariant]=await sql`
    INSERT INTO commerce_product_variants
      (product_id,sku,title,price_toman,stock_on_hand)
    VALUES (${physical.id},'OP-FOUNDATION-PHYSICAL','مدل فیزیکی',100000,10)
    RETURNING id
  `
  async function customer(email,token,verified=true){
    const [c]=await sql`
      INSERT INTO commerce_customers(email,full_name)
      VALUES (${email},'Synthetic CI customer') RETURNING id
    `
    await sql`
      INSERT INTO commerce_customer_credentials
        (customer_id,password_hash,email_verified_at)
      VALUES (${c.id},'CI-not-a-real-login-hash',${verified ? new Date() : null})
    `
    await sql`
      INSERT INTO commerce_customer_sessions(customer_id,token_hash,expires_at)
      VALUES (${c.id},${hash(token)},now()+interval '1 hour')
    `
    const [cart]=await sql`
      INSERT INTO commerce_cart_sessions(customer_id,token_hash,expires_at)
      VALUES (${c.id},${hash(token+'_cart')},now()+interval '1 day')
      RETURNING id
    `
    return { id:c.id,cart:cart.id,token }
  }
  const first=await customer('op-foundation-first@example.test',oneToken)
  const second=await customer('op-foundation-second@example.test',twoToken)
  const unverified=await customer('op-foundation-unverified@example.test',unverifiedToken,false)

  const [admin]=await sql`
    INSERT INTO commerce_admins(email,name,password_hash)
    VALUES ('op-foundation-admin@example.test','CI approval tester','ci-only')
    RETURNING id
  `
  await sql`
    INSERT INTO commerce_admin_sessions(admin_id,token_hash,expires_at)
    VALUES (${admin.id},${hash(adminToken)},now()+interval '1 hour')
  `
  await sql`
    INSERT INTO commerce_cart_items(cart_id,variant_id,quantity)
    VALUES (${unverified.cart},${variant.id},1)
  `

  server=spawn(process.execPath,['.output/server/index.mjs'],{
    env:{...process.env,DATABASE_URL:connection,PORT:'3194',HOST:'127.0.0.1',
      NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED:'true',
      NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED:'true',
      DROPZONE_ADMIN_ORIGIN:base,DROPZONE_SANDBOX_ORDERS_ENABLED:'true',
      DROPZONE_SHIPPING_QUOTES_ENABLED:'true',DROPZONE_SHIPPING_PACKAGE_PROFILES_ENABLED:'true',
      DROPZONE_INTERNAL_SWEEPER_ENABLED:'true',
      DROPZONE_INTERNAL_SWEEPER_SECRET:cronSecret},
    stdio:'ignore'
  })
  let ready=false
  for(let i=0;i<120;i++){
    try{if((await request('/api/v1/health/ready')).ok){ready=true;break}}
    catch{/* startup */}
    await sleep(150)
  }
  assert.equal(ready,true,'Nuxt did not start')
  const healthHeaderResponse=await request('/api/v1/health/ready')
  assert.equal(healthHeaderResponse.status,200)
  assert.match(healthHeaderResponse.headers.get('cache-control')||'',/no-store/)
  assert.equal(healthHeaderResponse.headers.get('x-content-type-options'),'nosniff')
  const privateAdminResponse=await request('/api/v1/admin/products',{cookie:'dz_admin_session='+adminToken})
  assert.equal(privateAdminResponse.status,200,await privateAdminResponse.clone().text())
  assert.match(privateAdminResponse.headers.get('cache-control')||'',/no-store/)
  const unauthorizedAdmin=await request('/api/v1/admin/products')
  assert.equal(unauthorizedAdmin.status,401)
  assert.match(unauthorizedAdmin.headers.get('cache-control')||'',/no-store/)
  for(const name of ['forwarded','x-forwarded-for','x-forwarded-host','x-forwarded-proto','via','x-real-ip']){
    const proxyResponse=await fetch(base+'/api/v1/sandbox/operational-drafts',{
      headers:{Cookie:cookie(oneToken),[name]:'127.0.0.1'}
    })
    assert.equal(proxyResponse.status,404,'Sandbox must reject proxy indicator '+name)
  }
  assert.equal((await request('/api/v1/sandbox/operational-drafts',{cookie:cookie(oneToken)})).status,200)


  assert.equal((await order(unverifiedToken,'240000','op_unverified_20261108')).status,409)
  assert.equal((await request('/api/v1/sandbox/operational-drafts',{
    method:'POST',body:{request_key:'unauthenticated_order_ci',expected_subtotal_toman:'240000'}
  })).status,401)
  assert.equal((await request('/api/v1/sandbox/operational-drafts',{
    method:'POST',cookie:cookie(oneToken),origin:'https://evil.test',
    body:{request_key:'blocked_origin_ci',expected_subtotal_toman:'480000'}
  })).status,403)

  await sql`
    INSERT INTO commerce_cart_items(cart_id,variant_id,quantity)
    VALUES (${first.cart},${variant.id},2)
  `
  assert.equal((await order(oneToken)).status,409,'Seller approval is mandatory')
  const approvalPath='/api/v1/admin/product-approvals/'+product.id
  const snapshotRes=await request(approvalPath,{cookie:'dz_admin_session='+adminToken})
  assert.equal(snapshotRes.status,200)
  const snapshot=(await snapshotRes.json()).data
  const approvalRes=await request(approvalPath,{
    method:'POST',cookie:'dz_admin_session='+adminToken,
    body:{action:'approve',fingerprint:snapshot.fingerprint,
      supplier_name:'CI-only supplier',supplier_reference:'CI-SYNTHETIC-INV-101',
      review_note:'Synthetic test; checked illustrative item metadata and rights.',
      image_rights_confirmed:true,price_stock_confirmed:true,
      specifications_confirmed:true,fulfillment_confirmed:true}
  })
  assert.equal(approvalRes.status,200,await approvalRes.clone().text())
  // Digital-only proforma works even when manual carrier feature is disabled.
  const digitalEstimateResponse=await request('/api/v1/checkout/proforma',{
    cookie:cookie(oneToken),
  })
  assert.equal(digitalEstimateResponse.status,200,await digitalEstimateResponse.clone().text())
  const digitalEstimate=(await digitalEstimateResponse.json()).data
  assert.equal(digitalEstimate.requires_delivery,false)
  assert.equal(digitalEstimate.review_ready,true)
  assert.equal(digitalEstimate.shipping,null)
  assert.equal(digitalEstimate.indicative_total_toman,'480000')
  assert.equal(digitalEstimate.payment_enabled,false)
  assert.equal(digitalEstimate.order_creation_enabled,false)
  assert.equal((await order(oneToken,'470000','op_wrong_price_ci')).status,409)
  const placed=await order(oneToken)
  assert.equal(placed.status,200,await placed.clone().text())
  const draft=(await placed.json()).data
  assert.equal(draft.status,'pending_payment')
  assert.equal(draft.payment_enabled,false)
  assert.equal(draft.replayed,false)
  const [afterHold]=await sql`
    SELECT stock_on_hand,stock_reserved FROM commerce_product_variants WHERE id=${variant.id}
  `
  assert.equal(afterHold.stock_on_hand,2)
  assert.equal(afterHold.stock_reserved,2)
  const healthPath='/api/v1/admin/orders/reservation-health'
  assert.equal((await request(healthPath)).status,401)
  const healthResponse=await request(healthPath,{cookie:'dz_admin_session='+adminToken})
  assert.equal(healthResponse.status,200,await healthResponse.clone().text())
  assert.match(healthResponse.headers.get('cache-control')||'',/no-store/)
  const health=(await healthResponse.json()).data
  assert.equal(health.pending_orders,1)
  assert.equal(health.held_units,'2')
  assert.equal(health.payment_enabled,false)
  const [reservationEvent]=await sql`SELECT event_type,held_units FROM commerce_operational_order_events WHERE order_id=${draft.id}`
  assert.equal(reservationEvent.event_type,'reserved')
  assert.equal(reservationEvent.held_units,2)
  await assert.rejects(sql`UPDATE commerce_operational_order_events SET held_units=1 WHERE order_id=${draft.id}`,/audit events are immutable/)


  const afterApproval=await request(approvalPath,{cookie:'dz_admin_session='+adminToken})
  assert.equal((await afterApproval.json()).data.status,'approved',
    'A temporary reservation must not revoke a seller approval')

  const replay=await order(oneToken)
  assert.equal(replay.status,200)
  const replayData=(await replay.json()).data
  assert.equal(replayData.id,draft.id)
  assert.equal(replayData.replayed,true)
  assert.equal((await order(oneToken,'480001')).status,409,'Cannot reuse key with changed amount')
  assert.equal((await cancel(twoToken,draft.id)).status,404,'Another user cannot cancel order')
  assert.equal((await cancel(oneToken,draft.id,'https://evil.test')).status,403)

  // Payment safety also exists at DB level, not just an absent Pay button.
  try{
    await sql`UPDATE commerce_orders SET status='paid' WHERE id=${draft.id}`
    assert.fail('Operational pending order must not become paid')
  }catch(err){assert.match(String(err.message),/cannot be marked paid/)}
  try{
    await sql`
      INSERT INTO commerce_payments(order_id,provider,amount_toman,status)
      VALUES (${draft.id},'forged-ci',480000,'verified')
    `
    assert.fail('Foundation must reject all payment inserts')
  }catch(err){assert.match(String(err.message),/payments are disabled/)}
  const intentPath='/api/v1/sandbox/operational-drafts/'+draft.id+'/payment-intent'
  const intentBody={request_key:'op_simulation_payment_key_ci',expected_total_toman:'480000'}
  const prepare=(body=intentBody,token=oneToken,origin=base)=>request(intentPath,{method:'POST',cookie:cookie(token),body,origin})
  assert.equal((await request(intentPath,{method:'POST',body:intentBody})).status,401)
  assert.equal((await prepare(intentBody,twoToken)).status,404)
  assert.equal((await prepare(intentBody,oneToken,'https://evil.test')).status,403)
  for(const amount of ['0','480000.0','0480000',480000,'1e6'])
    assert.equal((await prepare({...intentBody,expected_total_toman:amount})).status,400)
  assert.equal((await prepare({...intentBody,expected_total_toman:'480001'})).status,409)
  assert.equal((await prepare({...intentBody,provider:'external'})).status,400)
  const prepared=await Promise.all([prepare(),prepare()])
  for(const response of prepared)assert.equal(response.status,200,await response.clone().text())
  const intents=await Promise.all(prepared.map(response=>response.json()))
  assert.equal(intents[0].data.id,intents[1].data.id)
  assert.deepEqual(intents.map(result=>result.data.replayed).sort(),[false,true])
  assert.equal(intents[0].data.amount_toman,'480000')
  assert.equal(intents[0].data.payment_verified,false)
  assert.equal(intents[0].data.payment_enabled,false)
  assert.equal((await prepare({...intentBody,request_key:'op_another_simulation_key_ci'})).status,409)
  const [savedIntent]=await sql`SELECT id,amount_toman::text AS amount FROM commerce_operational_payment_intents WHERE order_id=${draft.id}`
  assert.equal(savedIntent.amount,'480000')
  await assert.rejects(sql`UPDATE commerce_operational_payment_intents SET amount_toman=1 WHERE id=${savedIntent.id}`,/intent is immutable/)
  assert.equal((await sql`SELECT status FROM commerce_orders WHERE id=${draft.id}`)[0].status,'pending_payment')
  assert.equal((await sql`SELECT stock_reserved FROM commerce_product_variants WHERE id=${variant.id}`)[0].stock_reserved,2)
  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_payments WHERE order_id=${draft.id}`)[0].count,0)
  const simulationPath='/api/v1/sandbox/operational-drafts/'+draft.id+'/payment-simulation'
  const simulationBody={intent_id:intents[0].data.id,event_key:'op_simulation_result_ci',expected_total_toman:'480000',outcome:'simulated_success'}
  const simulate=(body=simulationBody,token=oneToken,origin=base)=>request(simulationPath,{method:'POST',cookie:cookie(token),body,origin})
  assert.equal((await request(simulationPath)).status,401)
  assert.equal((await request(simulationPath,{cookie:cookie(twoToken)})).status,404)
  assert.equal((await simulate(simulationBody,twoToken)).status,404)
  assert.equal((await simulate(simulationBody,oneToken,'https://evil.test')).status,403)
  assert.equal((await simulate({...simulationBody,expected_total_toman:'480001'})).status,409)
  assert.equal((await simulate({...simulationBody,outcome:'paid'})).status,400)
  const simulated=await Promise.all([simulate(),simulate()])
  for(const response of simulated)assert.equal(response.status,200,await response.clone().text())
  const results=await Promise.all(simulated.map(response=>response.json()))
  assert.equal(results[0].data.id,results[1].data.id)
  assert.deepEqual(results.map(result=>result.data.replayed).sort(),[false,true])
  assert.equal(results[0].data.outcome,'simulated_success')
  assert.equal(results[0].data.payment_verified,false)
  assert.equal(results[0].data.payment_enabled,false)
  assert.equal((await simulate({...simulationBody,outcome:'simulated_failure'})).status,409)
  assert.equal((await simulate({...simulationBody,event_key:'op_simulation_other_event_ci'})).status,409)
  const recovered=await request(simulationPath,{cookie:cookie(oneToken)})
  assert.equal(recovered.status,200,await recovered.clone().text())
  assert.match(recovered.headers.get('cache-control')||'',/no-store/)
  const recoveredData=(await recovered.json()).data
  assert.equal(recoveredData.result.id,results[0].data.id)
  assert.equal(recoveredData.order_status,'pending_payment')
  assert.equal(recoveredData.payment_verified,false)
  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_payments WHERE order_id=${draft.id}`)[0].count,0)
  assert.equal((await sql`SELECT stock_reserved FROM commerce_product_variants WHERE id=${variant.id}`)[0].stock_reserved,2)
  await assert.rejects(sql`UPDATE commerce_operational_payment_simulations SET outcome='simulated_failure' WHERE intent_id=${simulationBody.intent_id}`,/result is immutable/)
  const rehearsalPath='/api/v1/admin/orders/'+draft.id+'/fulfillment-rehearsal'
  const rehearsalBody={kind:'digital',step:'reviewed',request_key:'op_rehearsal_review_ci'}
  const rehearse=(body=rehearsalBody)=>request(rehearsalPath,{method:'POST',cookie:'dz_admin_session='+adminToken,body})
  assert.equal((await request(rehearsalPath)).status,401)
  const beforeRehearsal=await request(rehearsalPath,{cookie:'dz_admin_session='+adminToken})
  assert.equal(beforeRehearsal.status,200,await beforeRehearsal.clone().text())
  assert.equal((await beforeRehearsal.json()).data.eligible,true)
  assert.equal((await rehearse({...rehearsalBody,step:'handoff_rehearsed'})).status,409)
  assert.equal((await rehearse({...rehearsalBody,kind:'physical'})).status,409)
  const reviewAttempts=await Promise.all([rehearse(),rehearse()])
  for(const response of reviewAttempts)assert.equal(response.status,200,await response.clone().text())
  const reviews=await Promise.all(reviewAttempts.map(response=>response.json()))
  assert.equal(reviews[0].data.event_id,reviews[1].data.event_id)
  assert.deepEqual(reviews.map(result=>result.data.replayed).sort(),[false,true])
  assert.equal((await rehearse({...rehearsalBody,step:'prepared'})).status,409)
  for(const step of ['prepared','handoff_rehearsed']){
    const response=await rehearse({kind:'digital',step,request_key:'op_rehearsal_'+step+'_ci'})
    assert.equal(response.status,200,await response.clone().text())
  }
  const digitalDeliveryPath='/api/v1/sandbox/operational-drafts/'+draft.id+'/digital-delivery'
  const readDelivery=()=>request(digitalDeliveryPath,{cookie:cookie(oneToken)})
  assert.equal((await request(digitalDeliveryPath)).status,401)
  assert.equal((await request(digitalDeliveryPath,{cookie:cookie(twoToken)})).status,404)
  const waitingDelivery=await readDelivery()
  assert.equal(waitingDelivery.status,200,await waitingDelivery.clone().text())
  const waitingPreview=(await waitingDelivery.json()).data
  assert.equal(waitingPreview.status,'waiting')
  assert.deepEqual(waitingPreview.items,[])
  const inventoryPath='/api/v1/admin/products/'+variant.id+'/synthetic-licenses'
  const allocationPath='/api/v1/admin/orders/'+draft.id+'/synthetic-licenses'
  const adminCookie='dz_admin_session='+adminToken
  const batchBody={variant_id:variant.id,quantity:3,request_key:'op_synthetic_batch_ci'}
  const generate=(body=batchBody,origin=base)=>request(inventoryPath,{method:'POST',cookie:adminCookie,body,origin})
  const allocate=(key='op_synthetic_allocate_ci')=>request(allocationPath,{method:'POST',cookie:adminCookie,body:{request_key:key}})
  assert.equal((await request(inventoryPath)).status,401)
  assert.equal((await generate(batchBody,'https://evil.test')).status,403)
  assert.equal((await generate({...batchBody,quantity:101})).status,400)
  assert.equal((await generate({...batchBody,code:'real-code-not-allowed'})).status,400)
  assert.equal((await allocate()).status,409)
  const batches=await Promise.all([generate(),generate()])
  for(const response of batches)assert.equal(response.status,200,await response.clone().text())
  const generated=await Promise.all(batches.map(response=>response.json()))
  assert.equal(generated[0].data.batch_id,generated[1].data.batch_id)
  assert.deepEqual(generated.map(result=>result.data.replayed).sort(),[false,true])
  assert.equal((await generate({...batchBody,quantity:4})).status,409)
  const allocations=await Promise.all([allocate(),allocate()])
  for(const response of allocations)assert.equal(response.status,200,await response.clone().text())
  const allocated=await Promise.all(allocations.map(response=>response.json()))
  assert.equal(allocated[0].data.allocation.id,allocated[1].data.allocation.id)
  assert.deepEqual(allocated.map(result=>result.data.replayed).sort(),[false,true])
  assert.equal(allocated[0].data.lines[0].assigned,2)
  const deliveryResponse=await readDelivery()
  assert.equal(deliveryResponse.status,200,await deliveryResponse.clone().text())
  assert.match(deliveryResponse.headers.get('cache-control')||'',/no-store/)
  const preview=(await deliveryResponse.json()).data
  assert.equal(preview.status,'preview_ready')
  assert.equal(preview.simulation_only,true)
  assert.equal(preview.payment_verified,false)
  assert.equal(preview.real_license_delivery_enabled,false)
  assert.equal(preview.items.length,1)
  assert.equal(preview.items[0].references.length,2)
  assert.equal(new Set(preview.items[0].references).size,2)
  assert.ok(preview.items[0].references.every(reference=>/^TEST-[a-f0-9-]{36}$/.test(reference)))
  assert.deepEqual((await (await readDelivery()).json()).data,preview)
  assert.ok(!JSON.stringify(preview).includes('request_key'))
  assert.ok(!JSON.stringify(preview).includes('admin_id'))

  assert.equal(allocated[0].data.real_license_delivery_enabled,false)
  assert.equal((await allocate('op_synthetic_other_key_ci')).status,409)
  const inventory=(await (await request(inventoryPath,{cookie:adminCookie})).json()).data
  assert.equal(inventory.generated,3)
  assert.equal(inventory.assigned,2)
  assert.equal(inventory.available,1)
  await assert.rejects(sql`DELETE FROM commerce_digital_rehearsal_assignments WHERE allocation_id=${allocated[0].data.allocation.id}`,/immutable/)
  const rehearsed=(await (await request(rehearsalPath,{cookie:'dz_admin_session='+adminToken})).json()).data
  assert.deepEqual(rehearsed.groups[0].events.map(event=>event.step),['reviewed','prepared','handoff_rehearsed'])
  assert.equal(rehearsed.groups[0].next_step,null)
  assert.equal(rehearsed.live_fulfillment_enabled,false)
  assert.equal(rehearsed.payment_verified,false)
  assert.equal((await sql`SELECT status FROM commerce_orders WHERE id=${draft.id}`)[0].status,'pending_payment')
  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_shipments WHERE order_id=${draft.id}`)[0].count,0)
  assert.equal((await sql`SELECT stock_reserved FROM commerce_product_variants WHERE id=${variant.id}`)[0].stock_reserved,2)
  // A mismatched reservation must not release stock or close the order.
  await sql`UPDATE commerce_operational_order_holds SET quantity=1 WHERE order_id=${draft.id}`
  const inconsistentPreview=(await (await readDelivery()).json()).data
  assert.equal(inconsistentPreview.status,'unavailable')
  assert.deepEqual(inconsistentPreview.items,[])
  const inconsistentRehearsal=(await (await request(rehearsalPath,{cookie:adminCookie})).json()).data
  assert.equal(inconsistentRehearsal.eligible,false)


  assert.equal((await cancel(oneToken,draft.id)).status,409)
  assert.equal((await sql`SELECT stock_reserved FROM commerce_product_variants WHERE id=${variant.id}`)[0].stock_reserved,2)
  assert.equal((await sql`SELECT status FROM commerce_orders WHERE id=${draft.id}`)[0].status,'pending_payment')
  await sql`UPDATE commerce_operational_order_holds SET quantity=2 WHERE order_id=${draft.id}`
  await sql`UPDATE commerce_product_variants SET stock_reserved=1 WHERE id=${variant.id}`
  const missingStockPreview=(await (await readDelivery()).json()).data
  assert.equal(missingStockPreview.status,'unavailable')
  assert.deepEqual(missingStockPreview.items,[])
  await sql`UPDATE commerce_product_variants SET stock_reserved=2 WHERE id=${variant.id}`
  assert.equal((await (await readDelivery()).json()).data.status,'preview_ready')

  assert.equal((await cancel(oneToken,draft.id)).status,200)
  assert.equal((await (await cancel(oneToken,draft.id)).json()).data.replayed,true)
  const cancellationEvents=await sql`SELECT event_type FROM commerce_operational_order_events WHERE order_id=${draft.id} ORDER BY id`
  assert.deepEqual(cancellationEvents.map(e=>e.event_type),['reserved','customer_cancelled'])
  const cancelledRehearsal=(await (await request(rehearsalPath,{cookie:'dz_admin_session='+adminToken})).json()).data
  assert.equal(cancelledRehearsal.eligible,false)
  assert.equal(cancelledRehearsal.groups[0].events.length,3)
  const cancelledAllocation=(await (await request(allocationPath,{cookie:adminCookie})).json()).data
  assert.equal(cancelledAllocation.eligible,false)
  assert.equal(cancelledAllocation.lines[0].assigned,2)
  const revokedPreview=(await (await readDelivery()).json()).data
  assert.equal(revokedPreview.status,'unavailable')
  assert.deepEqual(revokedPreview.items,[])



  const cancelledIntent=await prepare()
  assert.equal(cancelledIntent.status,200,await cancelledIntent.clone().text())
  assert.equal((await cancelledIntent.json()).data.status,'cancelled')
  const historical=await request(simulationPath,{cookie:cookie(oneToken)})
  const historyData=(await historical.json()).data
  assert.equal(historyData.order_status,'cancelled')
  assert.equal(historyData.result.outcome,'simulated_success')
  assert.equal(historyData.payment_verified,false)



  assert.equal((await sql`
    SELECT stock_reserved FROM commerce_product_variants WHERE id=${variant.id}
  `)[0].stock_reserved,0)

  // Physical drafts require an accepted advisory quote; no real carrier/payment.
  await sql`
    INSERT INTO commerce_cart_items(cart_id,variant_id,quantity)
    VALUES (${first.cart},${physicalVariant.id},1)
  `
  assert.equal((await order(oneToken,'100000','op_physical_blocked_ci')).status,409)
  const physicalApprovalPath='/api/v1/admin/product-approvals/'+physical.id
  const physicalApproval=(await (await request(physicalApprovalPath,{cookie:'dz_admin_session='+adminToken})).json()).data
  const approvedPhysical=await request(physicalApprovalPath,{
    method:'POST',cookie:'dz_admin_session='+adminToken,
    body:{action:'approve',fingerprint:physicalApproval.fingerprint,
      supplier_name:'Synthetic CI supplier',supplier_reference:'CI-PHYSICAL-1',
      review_note:'Synthetic physical product for reservation integration test.',
      image_rights_confirmed:true,price_stock_confirmed:true,
      specifications_confirmed:true,fulfillment_confirmed:true}
  })
  assert.equal(approvedPhysical.status,200,await approvedPhysical.clone().text())
  await sql`
    INSERT INTO commerce_variant_shipping_profiles
      (variant_id,weight_grams,length_mm,width_mm,height_mm,fragile,verification_reference,verified_by_admin)
    VALUES (${physicalVariant.id},1000,200,150,100,false,'Synthetic CI measurement',${admin.id})
  `
  const shippingRequest=await request('/api/v1/customer/shipping/requests',{
    method:'POST',cookie:cookie(oneToken),
    body:{request_key:'op_physical_shipping_request_ci',province:'Tehran',city:'Tehran'}
  })
  assert.equal(shippingRequest.status,200,await shippingRequest.clone().text())
  const shippingRequestId=(await shippingRequest.json()).data.id
  const offered=await request('/api/v1/admin/shipping/requests/'+shippingRequestId+'/quote',{
    method:'POST',cookie:'dz_admin_session='+adminToken,
    body:{carrier_name:'CI carrier',service_name:'CI standard',source_reference:'CI-RATE-1',
      fee_toman:'25000',source_confirmed:true}
  })
  assert.equal(offered.status,200,await offered.clone().text())
  const quoteId=(await offered.json()).data.id
  const intent={request_id:shippingRequestId,quote_id:quoteId,expected_fee_toman:'25000',
    address:{recipient_name:'Synthetic CI recipient',phone:'09000000000',province:'Tehran',city:'Tehran',
      address:'Synthetic CI test address',postal_code:'0000000000'}}
  const physicalKey='op_physical_with_quote_ci'
  assert.equal((await order(oneToken,'100000',physicalKey,intent)).status,409,'Unaccepted offer blocked')
  const acceptance=await request('/api/v1/customer/shipping/requests/'+shippingRequestId+'/accept',{
    method:'POST',cookie:cookie(oneToken),body:{quote_id:quoteId,expected_fee_toman:'25000'}
  })
  assert.equal(acceptance.status,200,await acceptance.clone().text())
  assert.equal((await order(oneToken,'100000',physicalKey,{...intent,expected_fee_toman:'26000'})).status,409)
  assert.equal((await order(oneToken,'100000',physicalKey,{...intent,address:{...intent.address,city:'Karaj'}})).status,409)
  assert.equal((await order(twoToken,'100000',physicalKey,intent)).status,409)
  const [originalQuote]=await sql`SELECT created_at::text AS created_at,expires_at::text AS expires_at,accepted_at::text AS accepted_at
    FROM commerce_checkout_shipping_quotes WHERE id=${quoteId}`
  await sql`UPDATE commerce_checkout_shipping_quotes SET created_at=now()-interval '20 minutes',
    accepted_at=now()-interval '19 minutes',expires_at=now()-interval '1 minute' WHERE id=${quoteId}`
  assert.equal((await order(oneToken,'100000',physicalKey,intent)).status,409,'Expired quote blocked')
  await sql`UPDATE commerce_checkout_shipping_quotes SET created_at=${originalQuote.created_at}::timestamptz,
    accepted_at=${originalQuote.accepted_at}::timestamptz,expires_at=${originalQuote.expires_at}::timestamptz WHERE id=${quoteId}`
  assert.equal((await sql`SELECT stock_reserved FROM commerce_product_variants WHERE id=${physicalVariant.id}`)[0].stock_reserved,0)
  const physicalDraftResponse=await order(oneToken,'100000',physicalKey,intent)
  assert.equal(physicalDraftResponse.status,200,await physicalDraftResponse.clone().text())
  const physicalDraft=(await physicalDraftResponse.json()).data
  assert.equal(physicalDraft.shipping_toman,'25000')
  assert.equal(physicalDraft.total_toman,'125000')
  const planPath=id=>'/api/v1/admin/orders/'+id+'/fulfillment-plan'
  assert.equal((await request(planPath(physicalDraft.id))).status,401)
  const planResponse=await request(planPath(physicalDraft.id),{cookie:'dz_admin_session='+adminToken})
  assert.equal(planResponse.status,200,await planResponse.clone().text())
  assert.match(planResponse.headers.get('cache-control')||'',/no-store/)
  const physicalPlan=(await planResponse.json()).data
  assert.equal(physicalPlan.stage,'awaiting_verified_payment')
  assert.equal(physicalPlan.groups.find(group=>group.kind==='physical').units,1)
  assert.equal(physicalPlan.shipping.city,'Tehran')
  assert.deepEqual(physicalPlan.issues,[])
  assert.equal(physicalPlan.live_fulfillment_enabled,false)
  assert.equal(physicalPlan.payment_verified,false)
  const digitalPlanResponse=await request(planPath(draft.id),{cookie:'dz_admin_session='+adminToken})
  assert.equal(digitalPlanResponse.status,200,await digitalPlanResponse.clone().text())
  const digitalPlan=(await digitalPlanResponse.json()).data
  assert.equal(digitalPlan.stage,'cancelled')
  assert.equal(digitalPlan.groups.find(group=>group.kind==='digital').units,2)
  assert.equal(digitalPlan.simulation_outcome,'simulated_success')
  assert.equal(digitalPlan.digital_delivery_enabled,false)
  assert.equal(digitalPlan.shipping,null)

  const physicalPaymentPath='/api/v1/sandbox/operational-drafts/'+physicalDraft.id+'/payment-intent'
  const physicalPaymentBody={request_key:'op_physical_payment_intent_ci',expected_total_toman:'125000'}
  assert.equal((await request(physicalPaymentPath,{method:'POST',cookie:cookie(oneToken),
    body:{...physicalPaymentBody,expected_total_toman:'100000'}})).status,409)
  const physicalPayment=await request(physicalPaymentPath,{method:'POST',cookie:cookie(oneToken),body:physicalPaymentBody})
  assert.equal(physicalPayment.status,200,await physicalPayment.clone().text())
  const physicalIntent=(await physicalPayment.json()).data
  assert.equal(physicalIntent.amount_toman,'125000')
  const physicalSimulationPath='/api/v1/sandbox/operational-drafts/'+physicalDraft.id+'/payment-simulation'
  const failureBody={intent_id:physicalIntent.id,event_key:'op_physical_failure_event_ci',expected_total_toman:'125000',outcome:'simulated_failure'}
  const failedSimulation=await request(physicalSimulationPath,{method:'POST',cookie:cookie(oneToken),body:failureBody})
  assert.equal(failedSimulation.status,200,await failedSimulation.clone().text())
  const failedData=(await failedSimulation.json()).data
  assert.equal(failedData.outcome,'simulated_failure')
  assert.equal(failedData.payment_verified,false)
  const reconciliationPath='/api/v1/admin/orders/payment-reconciliation'
  assert.equal((await request(reconciliationPath)).status,401)
  const reportResponse=await request(reconciliationPath,{cookie:'dz_admin_session='+adminToken})
  assert.equal(reportResponse.status,200,await reportResponse.clone().text())
  assert.match(reportResponse.headers.get('cache-control')||'',/no-store/)
  const report=(await reportResponse.json()).data
  assert.equal(report.simulation_only,true)
  assert.equal(report.payment_enabled,false)
  assert.equal(report.payment_verified,false)
  assert.equal(report.totals.simulated_success,'1')
  assert.equal(report.totals.simulated_failure,'1')
  assert.equal(report.totals.simulated_success_amount_toman,'480000')
  assert.equal(report.totals.inconsistent_orders,'0')
  const refundPath='/api/v1/admin/orders/'+draft.id+'/simulated-refunds'
  const refundBody={simulation_id:results[0].data.id,request_key:'op_refund_partial_ci',amount_toman:'120000',expected_remaining_toman:'480000'}
  const refund=(body=refundBody,origin=base)=>request(refundPath,{method:'POST',cookie:'dz_admin_session='+adminToken,body,origin})
  assert.equal((await request(refundPath)).status,401)
  assert.equal((await refund(refundBody,'https://evil.test')).status,403)
  assert.equal((await refund({...refundBody,amount_toman:'480001'})).status,409)
  const attempts=await Promise.all([refund(),refund()])
  for(const response of attempts)assert.equal(response.status,200,await response.clone().text())
  const partial=await Promise.all(attempts.map(response=>response.json()))
  assert.equal(partial[0].data.id,partial[1].data.id)
  assert.deepEqual(partial.map(entry=>entry.data.replayed).sort(),[false,true])
  assert.equal(partial[0].data.simulated_remaining_toman,'360000')
  assert.equal((await refund({...refundBody,amount_toman:'120001'})).status,409)
  const fullBody={...refundBody,request_key:'op_refund_remaining_ci',amount_toman:'360000',expected_remaining_toman:'360000'}
  const competing=await Promise.all([refund(fullBody),refund({...fullBody,request_key:'op_refund_competing_ci'})])
  assert.deepEqual(competing.map(response=>response.status).sort(),[200,409])
  const ledgerResponse=await request(refundPath,{cookie:'dz_admin_session='+adminToken})
  assert.equal(ledgerResponse.status,200,await ledgerResponse.clone().text())
  const ledger=(await ledgerResponse.json()).data
  assert.equal(ledger.simulated_refunded_toman,'480000')
  assert.equal(ledger.simulated_remaining_toman,'0')
  assert.equal(ledger.can_simulate_refund,false)
  assert.equal(ledger.refunds.length,2)
  assert.equal(ledger.payment_verified,false)
  assert.equal((await refund({...refundBody,request_key:'op_refund_extra_ci',amount_toman:'1',expected_remaining_toman:'1'})).status,409)
  const failedRefund=await request('/api/v1/admin/orders/'+physicalDraft.id+'/simulated-refunds',{
    method:'POST',cookie:'dz_admin_session='+adminToken,body:{...refundBody,simulation_id:failedData.id}
  })
  assert.equal(failedRefund.status,409)
  const afterRefund=(await (await request(reconciliationPath,{cookie:'dz_admin_session='+adminToken})).json()).data
  assert.equal(afterRefund.totals.simulated_refunded_amount_toman,'480000')
  assert.equal(afterRefund.totals.simulated_refund_count,'2')
  assert.equal(afterRefund.totals.inconsistent_orders,'0')
  assert.equal(afterRefund.totals.simulated_success_amount_toman,'480000')
  assert.equal((await sql`SELECT status FROM commerce_orders WHERE id=${draft.id}`)[0].status,'cancelled')

  assert.ok(report.rows.length<=50)
  const historicalSuccess=report.rows.find(row=>row.order_id===draft.id)
  assert.equal(historicalSuccess.order_status,'cancelled')
  assert.equal(historicalSuccess.simulation_status,'simulated_success')
  assert.deepEqual(historicalSuccess.issues,[])
  assert.equal(report.rows.find(row=>row.order_id===physicalDraft.id).result_amount_toman,'125000')
  assert.ok(report.rows.every(row=>!('request_key' in row)&&!('event_key' in row)&&!('customer_email' in row)))

  assert.equal((await sql`SELECT status FROM commerce_orders WHERE id=${physicalDraft.id}`)[0].status,'pending_payment')

  assert.equal(physicalDraft.payment_enabled,false)
  const draftListPath='/api/v1/sandbox/operational-drafts'
  const detailPath=draftListPath+'/'+physicalDraft.id
  assert.equal((await request(draftListPath)).status,401)
  assert.equal((await request(detailPath,{cookie:cookie(twoToken)})).status,404)
  const detailResponse=await request(detailPath,{cookie:cookie(oneToken)})
  assert.equal(detailResponse.status,200,await detailResponse.clone().text())
  assert.match(detailResponse.headers.get('cache-control')||'',/no-store/)
  const detail=(await detailResponse.json()).data
  assert.equal(detail.id,physicalDraft.id)
  assert.equal(detail.shipping.city,'Tehran')
  assert.equal(detail.total_toman,'125000')
  assert.equal(detail.hold_valid,true)
  assert.ok(Date.parse(detail.expires_at)>Date.parse(detail.server_now))
  assert.equal(detail.payment_enabled,false)
  const listResponse=await request(draftListPath,{cookie:cookie(oneToken)})
  assert.equal(listResponse.status,200,await listResponse.clone().text())
  const recent=(await listResponse.json()).data
  assert.ok(recent.some(row=>row.id===physicalDraft.id))
  assert.ok(recent.length<=10)
  const otherRecent=(await (await request(draftListPath,{cookie:cookie(twoToken)})).json()).data
  assert.ok(!otherRecent.some(row=>row.id===physicalDraft.id))

  const [storedShipping]=await sql`
    SELECT s.quote_id::text AS quote_id,s.fee_toman::text AS fee,
      h.expires_at<=s.quote_expires_at AS within_quote
    FROM commerce_operational_order_shipping s
    JOIN commerce_operational_order_holds h ON h.order_id=s.order_id
    WHERE s.order_id=${physicalDraft.id}
  `
  assert.equal(storedShipping.quote_id,quoteId)
  assert.equal(storedShipping.fee,'25000')
  assert.equal(storedShipping.within_quote,true)
  const sameDraft=await order(oneToken,'100000',physicalKey,intent)
  assert.equal(sameDraft.status,200,await sameDraft.clone().text())
  assert.equal((await sameDraft.json()).data.id,physicalDraft.id)
  assert.equal((await order(oneToken,'100000',physicalKey,{...intent,address:{...intent.address,address:'Different synthetic address'}})).status,409)
  assert.equal((await cancel(oneToken,physicalDraft.id)).status,200)
  const cancelledDetail=(await (await request(detailPath,{cookie:cookie(oneToken)})).json()).data
  assert.equal(cancelledDetail.status,'cancelled')
  assert.equal(cancelledDetail.hold_valid,false)

  assert.equal((await sql`SELECT stock_reserved FROM commerce_product_variants WHERE id=${physicalVariant.id}`)[0].stock_reserved,0)
  await sql`INSERT INTO commerce_cart_items(cart_id,variant_id,quantity) VALUES (${first.cart},${physicalVariant.id},1)`
  assert.equal((await order(oneToken,'100000','op_physical_reused_quote_ci',intent)).status,409)
  await sql`DELETE FROM commerce_cart_items WHERE cart_id=${first.cart}`

  // Independent successful physical rehearsal, still no actual shipping or payment.
  await sql`INSERT INTO commerce_cart_items(cart_id,variant_id,quantity) VALUES (${first.cart},${physicalVariant.id},1)`
  const shippingTestReq=await request('/api/v1/customer/shipping/requests',{method:'POST',cookie:cookie(oneToken),
    body:{request_key:'op_shipment_rehearsal_quote_ci',province:'Tehran',city:'Tehran'}})
  assert.equal(shippingTestReq.status,200,await shippingTestReq.clone().text())
  const shippingTestId=(await shippingTestReq.json()).data.id
  const shippingTestOffer=await request('/api/v1/admin/shipping/requests/'+shippingTestId+'/quote',{method:'POST',cookie:adminCookie,
    body:{carrier_name:'CI carrier',service_name:'CI standard',source_reference:'CI-REHEARSAL',fee_toman:'25000',source_confirmed:true}})
  assert.equal(shippingTestOffer.status,200,await shippingTestOffer.clone().text())
  const shippingTestQuote=(await shippingTestOffer.json()).data.id
  assert.equal((await request('/api/v1/customer/shipping/requests/'+shippingTestId+'/accept',{method:'POST',cookie:cookie(oneToken),body:{quote_id:shippingTestQuote,expected_fee_toman:'25000'}})).status,200)
  const shipmentDraftResponse=await order(oneToken,'100000','op_shipment_rehearsal_order_ci',{...intent,request_id:shippingTestId,quote_id:shippingTestQuote})
  assert.equal(shipmentDraftResponse.status,200,await shipmentDraftResponse.clone().text())
  const shipmentDraft=(await shipmentDraftResponse.json()).data
  const shipmentBase='/api/v1/admin/orders/'+shipmentDraft.id
  const shipmentPath=shipmentBase+'/shipment-rehearsal'
  const trackingPath='/api/v1/sandbox/operational-drafts/'+shipmentDraft.id+'/shipment-tracking'
  const customerReturnPath='/api/v1/sandbox/operational-drafts/'+shipmentDraft.id+'/return-rehearsal'
  const adminReturnPath=shipmentBase+'/return-rehearsal'
  const returnBody={request_key:'op_return_request_ci',reason:'damaged'}
  const submitReturn=(body=returnBody,token=oneToken,origin=base)=>request(customerReturnPath,{method:'POST',cookie:cookie(token),body,origin})
  const decideReturn=(body={request_key:'op_return_decision_ci',decision:'approved_test'},origin=base)=>request(adminReturnPath,{method:'POST',cookie:adminCookie,body,origin})
  assert.equal((await request(customerReturnPath)).status,401)
  assert.equal((await request(customerReturnPath,{cookie:cookie(twoToken)})).status,404)
  assert.equal((await submitReturn(returnBody,twoToken)).status,404)
  assert.equal((await submitReturn(returnBody,oneToken,'https://evil.test')).status,403)
  assert.equal((await submitReturn()).status,409)
  assert.equal((await decideReturn()).status,409)

  const readTracking=()=>request(trackingPath,{cookie:cookie(oneToken)})
  assert.equal((await request(trackingPath)).status,401)
  assert.equal((await request(trackingPath,{cookie:cookie(twoToken)})).status,404)
  const waitingTracking=await readTracking()
  assert.equal(waitingTracking.status,200,await waitingTracking.clone().text())
  const waitingData=(await waitingTracking.json()).data
  assert.equal(waitingData.status,'waiting')
  assert.equal(waitingData.history,null)
  const digitalTracking=(await (await request('/api/v1/sandbox/operational-drafts/'+draft.id+'/shipment-tracking',{cookie:cookie(oneToken)})).json()).data
  assert.equal(digitalTracking.status,'not_applicable')
  assert.equal(digitalTracking.history,null)

  const parcelBody={request_key:'op_shipment_create_ci',parcels:[{weight_grams:1200,length_mm:250,width_mm:200,height_mm:150},{weight_grams:100,length_mm:100,width_mm:100,height_mm:100}]}
  const createParcel=(body=parcelBody,origin=base)=>request(shipmentPath,{method:'POST',cookie:adminCookie,body,origin})
  const shipmentStep=(step,key)=>request(shipmentBase+'/shipment-rehearsal-event',{method:'POST',cookie:adminCookie,body:{step,request_key:key}})
  assert.equal((await request(shipmentPath)).status,401)
  assert.equal((await createParcel()).status,409)
  assert.equal((await createParcel(parcelBody,'https://evil.test')).status,403)
  const syntheticPayment=await request('/api/v1/sandbox/operational-drafts/'+shipmentDraft.id+'/payment-intent',{method:'POST',cookie:cookie(oneToken),body:{request_key:'op_shipment_payment_intent_ci',expected_total_toman:'125000'}})
  assert.equal(syntheticPayment.status,200,await syntheticPayment.clone().text())
  const shipmentIntent=(await syntheticPayment.json()).data
  const syntheticResult=await request('/api/v1/sandbox/operational-drafts/'+shipmentDraft.id+'/payment-simulation',{method:'POST',cookie:cookie(oneToken),body:{intent_id:shipmentIntent.id,event_key:'op_shipment_sim_result_ci',expected_total_toman:'125000',outcome:'simulated_success'}})
  assert.equal(syntheticResult.status,200,await syntheticResult.clone().text())
  for(const step of ['reviewed','prepared']){
    const response=await request(shipmentBase+'/fulfillment-rehearsal',{method:'POST',cookie:adminCookie,body:{kind:'physical',step,request_key:'op_shipment_'+step+'_ci'}})
    assert.equal(response.status,200,await response.clone().text())
  }
  assert.equal((await createParcel({...parcelBody,parcels:[{...parcelBody.parcels[0],weight_grams:0}]})).status,400)
  const shipmentAttempts=await Promise.all([createParcel(),createParcel()])
  for(const response of shipmentAttempts)assert.equal(response.status,200,await response.clone().text())
  const shipments=await Promise.all(shipmentAttempts.map(response=>response.json()))
  assert.equal(shipments[0].data.shipment.id,shipments[1].data.shipment.id)
  assert.deepEqual(shipments.map(entry=>entry.data.replayed).sort(),[false,true])
  assert.equal(shipments[0].data.shipment.total_weight_grams,1300)
  assert.equal(shipments[0].data.shipment.parcel_count,2)
  assert.match(shipments[0].data.shipment.tracking_reference,/^TEST-SHIP-/)
  assert.equal((await createParcel({...parcelBody,parcels:[parcelBody.parcels[0]]})).status,409)
  assert.equal((await shipmentStep('delivery_test','op_shipment_skip_ci')).status,409)
  assert.equal((await shipmentStep('packed_test','op_shipment_pack_ci')).status,200)
  const packedTracking=(await (await readTracking()).json()).data
  assert.deepEqual(packedTracking.history.events.map(event=>event.step),['packed_test'])

  assert.equal((await shipmentStep('dispatch_test','op_shipment_dispatch_ci')).status,409)
  const handoff=await request(shipmentBase+'/fulfillment-rehearsal',{method:'POST',cookie:adminCookie,body:{kind:'physical',step:'handoff_rehearsed',request_key:'op_shipment_handoff_ci'}})
  assert.equal(handoff.status,200,await handoff.clone().text())
  const dispatch=await Promise.all([shipmentStep('dispatch_test','op_shipment_dispatch_ci'),shipmentStep('dispatch_test','op_shipment_dispatch_ci')])
  for(const response of dispatch)assert.equal(response.status,200,await response.clone().text())
  assert.equal((await shipmentStep('delivery_test','op_shipment_delivery_ci')).status,200)
  const shipmentState=(await (await request(shipmentPath,{cookie:adminCookie})).json()).data
  assert.deepEqual(shipmentState.events.map(event=>event.step),['packed_test','dispatch_test','delivery_test'])
  assert.equal(shipmentState.real_shipping_enabled,false)
  assert.equal(shipmentState.next_step,null)
  const trackingResponse=await readTracking()
  assert.equal(trackingResponse.status,200,await trackingResponse.clone().text())
  assert.match(trackingResponse.headers.get('cache-control')||'',/no-store/)
  const tracking=(await trackingResponse.json()).data
  assert.equal(tracking.status,'tracking_preview')
  assert.equal(tracking.order_status,'pending_payment')
  assert.equal(tracking.simulation_only,true)
  assert.equal(tracking.real_shipping_enabled,false)
  assert.equal(tracking.payment_verified,false)
  assert.equal(tracking.history.parcel_count,2)
  assert.equal((await submitReturn({...returnBody,reason:'invalid'})).status,400)
  const returnAttempts=await Promise.all([submitReturn(),submitReturn()])
  for(const response of returnAttempts)assert.equal(response.status,200,await response.clone().text())
  const returns=await Promise.all(returnAttempts.map(response=>response.json()))
  assert.equal(returns[0].data.request.id,returns[1].data.request.id)
  assert.deepEqual(returns.map(result=>result.data.replayed).sort(),[false,true])
  assert.equal((await submitReturn({...returnBody,reason:'wrong_item'})).status,409)
  assert.equal((await request(adminReturnPath)).status,401)
  assert.equal((await decideReturn(undefined,'https://evil.test')).status,403)
  const reviewResponse=await request(adminReturnPath,{cookie:adminCookie})
  assert.equal(reviewResponse.status,200,await reviewResponse.clone().text())
  assert.equal((await reviewResponse.json()).data.can_review,true)
  const decisions=await Promise.all([decideReturn(),decideReturn()])
  for(const response of decisions)assert.equal(response.status,200,await response.clone().text())
  assert.deepEqual((await Promise.all(decisions.map(response=>response.json()))).map(result=>result.data.replayed).sort(),[false,true])
  assert.equal((await decideReturn({request_key:'op_return_reject_ci',decision:'rejected_test'})).status,409)
  const returnResponse=await request(customerReturnPath,{cookie:cookie(oneToken)})
  assert.equal(returnResponse.status,200,await returnResponse.clone().text())
  assert.match(returnResponse.headers.get('cache-control')||'',/no-store/)
  const returned=(await returnResponse.json()).data
  assert.equal(returned.request.decision,'approved_test')
  assert.equal(returned.request.reason,'damaged')
  assert.equal(returned.real_return_enabled,false)
  assert.equal(returned.refund_enabled,false)
  assert.equal(returned.payment_verified,false)
  assert.equal(returned.order_status,'pending_payment')
  assert.equal(returned.can_request,false)
  assert.equal(returned.can_review,false)
  assert.ok(!JSON.stringify(returned).includes('admin_id'))
  assert.ok(!JSON.stringify(returned).includes('request_key'))
  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_payments WHERE order_id=${shipmentDraft.id}`)[0].count,0)

  assert.equal(tracking.history.tracking_reference,shipmentState.shipment.tracking_reference)
  assert.deepEqual(tracking.history.events.map(event=>event.step),['packed_test','dispatch_test','delivery_test'])
  assert.deepEqual(tracking.destination,{province:'Tehran',city:'Tehran'})
  for(const key of ['admin_id','request_key','shipping_address','phone','weight_grams'])
    assert.ok(!JSON.stringify(tracking).includes(key))

  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_shipments WHERE order_id=${shipmentDraft.id}`)[0].count,0)
  assert.equal((await sql`SELECT status FROM commerce_orders WHERE id=${shipmentDraft.id}`)[0].status,'pending_payment')
  assert.equal((await cancel(oneToken,shipmentDraft.id)).status,200)
  const cancelledShipment=(await (await request(shipmentPath,{cookie:adminCookie})).json()).data
  assert.equal(cancelledShipment.eligible,false)
  assert.equal(cancelledShipment.events.length,3)
  const historicalTracking=(await (await readTracking()).json()).data
  assert.equal(historicalTracking.status,'cancelled')
  assert.equal(historicalTracking.order_status,'cancelled')
  assert.deepEqual(historicalTracking.history,tracking.history)
  assert.equal(historicalTracking.real_shipping_enabled,false)
  const historicalReturn=(await (await request(customerReturnPath,{cookie:cookie(oneToken)})).json()).data
  assert.equal(historicalReturn.order_status,'cancelled')
  assert.deepEqual(historicalReturn.request,returned.request)
  assert.equal(historicalReturn.can_request,false)
  assert.equal(historicalReturn.can_review,false)
  const notificationsPath='/api/v1/sandbox/notifications'
  const readNotifications=token=>request(notificationsPath,{cookie:cookie(token)})
  const acknowledge=(key,token=oneToken,origin=base)=>request(notificationsPath,{method:'POST',cookie:cookie(token),body:{event_key:key},origin})
  assert.equal((await request(notificationsPath)).status,401)
  const notificationsResponse=await readNotifications(oneToken)
  assert.equal(notificationsResponse.status,200,await notificationsResponse.clone().text())
  assert.match(notificationsResponse.headers.get('cache-control')||'',/no-store/)
  const notificationFeed=(await notificationsResponse.json()).data
  assert.equal(notificationFeed.simulation_only,true)
  assert.equal(notificationFeed.external_delivery_enabled,false)
  assert.equal(notificationFeed.payment_verified,false)
  assert.equal(notificationFeed.limit,50)
  assert.ok(notificationFeed.notifications.length<=50)
  assert.equal(notificationFeed.unread_recent,notificationFeed.notifications.length)
  assert.equal(new Set(notificationFeed.notifications.map(item=>item.event_key)).size,notificationFeed.notifications.length)
  const shipmentNotices=notificationFeed.notifications.filter(item=>item.order_id===shipmentDraft.id)
  for(const kind of ['reserved','simulated_success','shipment_created_test','packed_test','dispatch_test','delivery_test','return_requested_test','approved_test','customer_cancelled'])
    assert.ok(shipmentNotices.some(item=>item.kind===kind),'Missing notification '+kind)
  assert.ok(notificationFeed.notifications.some(item=>item.order_id===draft.id&&item.kind==='digital_allocated_test'))
  assert.ok(notificationFeed.notifications.some(item=>item.order_id===draft.id&&item.kind==='refund_recorded_test'))
  const target=shipmentNotices.find(item=>item.kind==='approved_test')
  const otherFeed=(await (await readNotifications(twoToken)).json()).data
  assert.ok(!otherFeed.notifications.some(item=>item.order_id===shipmentDraft.id))
  assert.equal((await acknowledge(target.event_key,twoToken)).status,404)
  assert.equal((await acknowledge(target.event_key,oneToken,'https://evil.test')).status,403)
  assert.equal((await acknowledge('invalid')).status,400)
  const readAttempts=await Promise.all([acknowledge(target.event_key),acknowledge(target.event_key)])
  for(const response of readAttempts)assert.equal(response.status,200,await response.clone().text())
  const refreshedFeed=(await (await readNotifications(oneToken)).json()).data
  assert.equal(refreshedFeed.unread_recent,notificationFeed.unread_recent-1)
  assert.ok(refreshedFeed.notifications.find(item=>item.event_key===target.event_key).read_at)
  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_rehearsal_notification_reads WHERE event_key=${target.event_key}`)[0].count,1)
  for(const field of ['request_key','admin_id','shipping_address','phone','simulated_reference','amount_toman'])
    assert.ok(!JSON.stringify(refreshedFeed).includes(field))




  // Concurrent customers try to reserve the same 2 units.
  for(const c of [first,second]){
    await sql`INSERT INTO commerce_cart_items(cart_id,variant_id,quantity)
      VALUES (${c.cart},${variant.id},2)`
  }
  const race=await Promise.all([
    order(oneToken,'480000','op_concurrent_first_ci'),
    order(twoToken,'480000','op_concurrent_second_ci'),
  ])
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
  const winnerIndex=race[0].status===200?0:1
  const winner=winnerIndex===0?first:second
  const winningDraft=(await race[winnerIndex].json()).data
  assert.equal((await sql`
    SELECT stock_reserved FROM commerce_product_variants WHERE id=${variant.id}
  `)[0].stock_reserved,2)
  assert.equal((await cancel(winner.token,winningDraft.id)).status,200)
  await sql`
    INSERT INTO commerce_cart_items(cart_id,variant_id,quantity)
    VALUES (${winner.cart},${variant.id},2)
  `

  // Create fresh hold for winner, then force its test TTL to expire.
  const freshKey='op_expiry_cycle_20261108'
  const expiryReq=await order(winner.token,'480000',freshKey)
  assert.equal(expiryReq.status,200,await expiryReq.clone().text())
  const expiryDraft=(await expiryReq.json()).data
  const beforeExpiry=await request('/api/v1/sandbox/operational-drafts/'+expiryDraft.id+'/payment-intent',{
    method:'POST',cookie:cookie(winner.token),body:{request_key:'op_before_expiry_intent_ci',expected_total_toman:'480000'}
  })
  assert.equal(beforeExpiry.status,200,await beforeExpiry.clone().text())
  const expiringIntent=(await beforeExpiry.json()).data

  await sql`
    UPDATE commerce_operational_order_holds
    SET created_at=now()-interval '20 minutes',
      expires_at=now()-interval '1 minute'
    WHERE order_id=${expiryDraft.id}
  `
  assert.equal((await request('/api/v1/sandbox/operational-drafts/'+expiryDraft.id+'/payment-intent',{
    method:'POST',cookie:cookie(winner.token),body:{request_key:'op_expired_payment_intent_ci',expected_total_toman:'480000'}
  })).status,409)
  const lateResultPath='/api/v1/sandbox/operational-drafts/'+expiryDraft.id+'/payment-simulation'
  const lateResultBody={intent_id:expiringIntent.id,event_key:'op_lifecycle_late_result_ci',expected_total_toman:'480000',outcome:'simulated_success'}
  assert.equal((await request(lateResultPath,{method:'POST',cookie:cookie(winner.token),body:lateResultBody})).status,409)
  assert.equal((await sql`SELECT COUNT(*)::integer AS count FROM commerce_operational_payment_simulations WHERE intent_id=${expiringIntent.id}`)[0].count,0)
  const sweepPath='/api/v1/internal/orders/sweep-expired'
  assert.equal((await request(sweepPath,{method:'POST'})).status,403)
  assert.equal((await request(sweepPath,{method:'POST',token:'a'.repeat(40)})).status,403)
  const sweeps=await Promise.all([
    request(sweepPath,{method:'POST',token:cronSecret}),
    request(sweepPath,{method:'POST',token:cronSecret}),
  ])
  for(const sweep of sweeps) assert.equal(sweep.status,200,await sweep.clone().text())
  const sweepResults=await Promise.all(sweeps.map(response=>response.json()))
  assert.equal(sweepResults.reduce((sum,result)=>sum+result.data.expired_orders,0),1,
    'Concurrent maintenance calls may release one expired order only once')
  assert.equal((await sql`
    SELECT status FROM commerce_orders WHERE id=${expiryDraft.id}
  `)[0].status,'cancelled')
  assert.equal((await sql`
    SELECT stock_reserved FROM commerce_product_variants WHERE id=${variant.id}
  `)[0].stock_reserved,0)
  assert.equal((await request(lateResultPath,{method:'POST',cookie:cookie(winner.token),body:lateResultBody})).status,409)
  const sweptAgain=await request(sweepPath,{method:'POST',token:cronSecret})
  assert.equal(sweptAgain.status,200)
  assert.equal((await sweptAgain.json()).data.expired_orders,0)
  // Exercise the real runner against the disposable local endpoint only.
  const runnerReport=await runSweeper(sweeperConfig({
    DROPZONE_SWEEPER_ORIGIN:base,DROPZONE_INTERNAL_SWEEPER_SECRET:cronSecret,
    DROPZONE_SWEEPER_MAX_BATCHES:'1',
  }))
  assert.equal(runnerReport.batches,1)
  assert.equal(runnerReport.expired_orders,0)
  assert.equal(runnerReport.reconciliation_required,0)
  assert.equal(runnerReport.outcome,'complete')

  const expiryEvents=await sql`SELECT event_type FROM commerce_operational_order_events WHERE order_id=${expiryDraft.id} ORDER BY id`
  assert.deepEqual(expiryEvents.map(e=>e.event_type),['reserved','hold_expired'])
  const expiryNotices=(await (await readNotifications(winner.token)).json()).data
  assert.ok(expiryNotices.notifications.some(item=>item.order_id===expiryDraft.id&&item.kind==='hold_expired'))

  const historyPath='/api/v1/admin/orders/reservation-events'
  assert.equal((await request(historyPath)).status,401)
  const historyResponse=await request(historyPath,{cookie:'dz_admin_session='+adminToken})
  assert.equal(historyResponse.status,200,await historyResponse.clone().text())
  assert.match(historyResponse.headers.get('cache-control')||'',/no-store/)
  const history=(await historyResponse.json()).data
  assert.ok(history.some(e=>e.order_id===expiryDraft.id&&e.event_type==='hold_expired'))
  assert.ok(history.length<=50)



  const [orders]=await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_operational_order_requests
  `
  const [payments]=await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_payments
    WHERE order_id IN (SELECT order_id FROM commerce_operational_order_requests)
  `
  assert.ok(orders.count>=3)
  assert.equal(payments.count,0)
  assert.equal((await sql`
    SELECT COUNT(*)::integer AS count FROM commerce_orders o
    JOIN commerce_operational_order_requests r ON r.order_id=o.id
    WHERE o.status NOT IN ('cancelled','pending_payment')
  `)[0].count,0)
  console.log('PASS operational order foundation: approvals, identity, idempotency, concurrency, TTL, cancellation and SQL-level no-payment')
}finally{
  server?.kill('SIGTERM')
  await sql.end({timeout:1})
}
