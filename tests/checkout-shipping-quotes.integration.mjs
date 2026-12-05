// Quote UAT against disposable PostgreSQL only; no payment or live order.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import postgres from 'postgres'
const url=process.env.DROPZONE_TEST_DATABASE_URL
if(!url||new URL(url).pathname!=='/dropzone_ci')throw new Error('Only disposable dropzone_ci allowed')
const sql=postgres(url,{max:1,prepare:false})
const base='http://127.0.0.1:3197'
const token='shipping_test_customer_ci'.padEnd(43,'x')
const adminToken='shipping_test_admin_ci'.padEnd(43,'y')
const hash=s=>createHash('sha256').update(s).digest('hex')
const cookie='dz_customer_session='+token
const adminCookie='dz_admin_session='+adminToken
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const send=(path,{method='GET',cookie:who,body,origin=base}={})=>fetch(base+path,{
  method,headers:{...(who?{Cookie:who}:{}),...(['POST','PUT'].includes(method)?{
    Origin:origin,'Content-Type':'application/json'}:{})},
  ...(['POST','PUT'].includes(method)?{body:JSON.stringify(body||{})}:{})
})
let server
try{
  for(const m of ['001_commerce_foundation','002_commerce_admin','003_product_media_gallery',
    '004_live_carts','005_customer_auth','006_customer_recovery','007_customer_profile',
    '009_product_approval_audit','012_checkout_shipping_quotes','013_shipping_package_profiles']){
    await sql.unsafe(readFileSync('server/db/migrations/'+m+'.sql','utf8'))
  }
  const [cat]=await sql`INSERT INTO commerce_categories(slug,name_fa)
    VALUES ('ship-quote-ci','تست ارسال') RETURNING id`
  const [p]=await sql`INSERT INTO commerce_products
    (category_id,slug,title_fa,kind,status,image_url,image_urls,specifications)
    VALUES (${cat.id},'ship-quote-ci-product','محصول تست','physical','active',
    'https://example.test/ci.png','["https://example.test/ci.png"]'::jsonb,
    '{"model":"ci"}'::jsonb) RETURNING id`
  const [v]=await sql`INSERT INTO commerce_product_variants
    (product_id,sku,title,price_toman,stock_on_hand)
    VALUES (${p.id},'DZ-SHIP-QUOTE-CI','مدل',500000,6) RETURNING id`
  const [c]=await sql`INSERT INTO commerce_customers(email,full_name)
    VALUES ('ship-quote-ci@example.test','CI customer') RETURNING id`
  await sql`INSERT INTO commerce_customer_credentials(customer_id,password_hash,email_verified_at)
    VALUES (${c.id},'test-only',now())`
  await sql`INSERT INTO commerce_customer_sessions(customer_id,token_hash,expires_at)
    VALUES (${c.id},${hash(token)},now()+interval '1 hour')`
  const outsiderToken='shipping_test_other_customer_ci'.padEnd(43,'q')
  const outsiderCookie='dz_customer_session='+outsiderToken
  const [outsider]=await sql`INSERT INTO commerce_customers(email,full_name)
    VALUES ('ship-quote-other-ci@example.test','CI outsider') RETURNING id`
  await sql`INSERT INTO commerce_customer_credentials(customer_id,password_hash,email_verified_at)
    VALUES (${outsider.id},'test-only',now())`
  await sql`INSERT INTO commerce_customer_sessions(customer_id,token_hash,expires_at)
    VALUES (${outsider.id},${hash(outsiderToken)},now()+interval '1 hour')`
  const [cart]=await sql`INSERT INTO commerce_cart_sessions(customer_id,token_hash,expires_at)
    VALUES (${c.id},${hash('ci-cart-token-shipping')},now()+interval '1 day') RETURNING id`
  await sql`INSERT INTO commerce_cart_items(cart_id,variant_id,quantity)
    VALUES (${cart.id},${v.id},2)`
  const [a]=await sql`INSERT INTO commerce_admins(email,name,password_hash)
    VALUES ('ship-quote-admin-ci@example.test','Quote admin','ci-only') RETURNING id`
  await sql`INSERT INTO commerce_admin_sessions(admin_id,token_hash,expires_at)
    VALUES (${a.id},${hash(adminToken)},now()+interval '1 hour')`
  server=spawn(process.execPath,['.output/server/index.mjs'],{env:{
    ...process.env,DATABASE_URL:url,HOST:'127.0.0.1',PORT:'3197',
    DROPZONE_SHIPPING_QUOTES_ENABLED:'true',NUXT_PUBLIC_SHIPPING_QUOTES_ENABLED:'true',
    DROPZONE_SHIPPING_PACKAGE_PROFILES_ENABLED:'true',
    NUXT_PUBLIC_SHIPPING_PACKAGE_PROFILES_ENABLED:'true',
    DROPZONE_ADMIN_ORIGIN:base,NUXT_PUBLIC_COMMERCE_CATALOG_ENABLED:'true',
    NUXT_PUBLIC_CUSTOMER_AUTH_ENABLED:'true'
  },stdio:'ignore'})
  let up=false
  for(let i=0;i<120;i++){try{if((await send('/api/v1/health/ready')).ok){up=true;break}}catch{/* Server is booting. */}await sleep(150)}
  assert.ok(up)
  const cr='/api/v1/customer/shipping'
  const ar='/api/v1/admin/shipping'
  const newRequest=(key='shipping_test_request_key_1')=>send(cr+'/requests',{
    method:'POST',cookie,body:{request_key:key,province:'Tehran',city:'Tehran'}})
  const proforma='/api/v1/checkout/proforma'
  assert.equal((await send(proforma)).status,401)
  const unapproved=(await (await send(proforma,{cookie})).json()).data
  assert.equal(unapproved.review_ready,false)
  assert.ok(unapproved.blockers.includes('cart_items_need_review'))
  assert.equal(unapproved.indicative_total_toman,null)
  assert.equal(unapproved.order_creation_enabled,false)
  assert.equal(unapproved.payment_enabled,false)
  assert.equal((await send(cr+'/current')).status,401)
  assert.equal((await send(ar+'/requests')).status,401)
  assert.equal((await newRequest()).status,409,'Unapproved product blocked')
  const review='/api/v1/admin/product-approvals/'+p.id
  const snap=(await (await send(review,{cookie:adminCookie})).json()).data
  const approve=await send(review,{method:'POST',cookie:adminCookie,body:{
    action:'approve',fingerprint:snap.fingerprint,supplier_name:'CI supplier',
    supplier_reference:'CI-REF-100',
    review_note:'Synthetic CI catalog for testing shipment rates.',
    image_rights_confirmed:true,price_stock_confirmed:true,
    specifications_confirmed:true,fulfillment_confirmed:true
  }})
  assert.equal(approve.status,200,await approve.clone().text())
  const withoutShipping=(await (await send(proforma,{cookie})).json()).data
  assert.equal(withoutShipping.subtotal_toman,'1000000')
  assert.equal(withoutShipping.review_ready,false)
  assert.ok(withoutShipping.blockers.includes('shipping_quote_missing_stale_or_expired'))
  assert.equal(withoutShipping.indicative_total_toman,null)
  // Approved product still cannot be quoted without verified package data.
  assert.equal((await newRequest()).status,409,'Missing package measurements must fail closed')
  const profilePath='/api/v1/admin/products/'+p.id+'/shipping-profiles'
  assert.equal((await send(profilePath)).status,401)
  assert.equal((await send(profilePath,{cookie:adminCookie})).status,200)
  const profileBody={
    variant_id:v.id,weight_grams:1600,length_mm:300,width_mm:180,
    height_mm:120,fragile:true,verification_reference:'Warehouse measured CI box #001',
    expected_revision:null
  }
  assert.equal((await send(profilePath,{method:'PUT',body:profileBody})).status,401)
  assert.equal((await send(profilePath,{method:'PUT',cookie:adminCookie,
    origin:'https://evil.example',body:profileBody})).status,403)
  assert.equal((await send(profilePath,{method:'PUT',cookie:adminCookie,
    body:{...profileBody,weight_grams:0}})).status,400)
  for (const invalid of [
    {weight_grams:100001}, {weight_grams:1.5}, {length_mm:9},
    {width_mm:3001}, {height_mm:10.5}, {verification_reference:'   '},
  ]) {
    assert.equal((await send(profilePath,{method:'PUT',cookie:adminCookie,
      body:{...profileBody,...invalid}})).status,400)
  }
  const emptyProfiles=(await (await send(profilePath,{cookie:adminCookie})).json()).data
  assert.equal(emptyProfiles.find(row=>row.variant_id===v.id).revision,null,
    'Invalid measurements must not create a profile')

  const savedPackage=await send(profilePath,{
    method:'PUT',cookie:adminCookie,body:profileBody
  })
  assert.equal(savedPackage.status,200,await savedPackage.clone().text())
  assert.equal((await savedPackage.json()).data.revision,1)
  assert.equal((await send(profilePath,{method:'PUT',cookie:adminCookie,
    body:profileBody})).status,409,'Concurrent stale editor must be rejected')
  const [auditOne]=await sql`
    SELECT COUNT(*)::integer AS total FROM commerce_variant_shipping_profile_events
    WHERE variant_id=${v.id}
  `
  assert.equal(auditOne.total,1)
  const made=await newRequest()
  assert.equal(made.status,200,await made.clone().text())
  const id=(await made.json()).data.id
  const packageSummaryPath=ar+'/requests/'+id+'/package-summary'
  assert.equal((await send(packageSummaryPath)).status,401)
  const packageSummaryResponse=await send(packageSummaryPath,{cookie:adminCookie})
  assert.equal(packageSummaryResponse.status,200,await packageSummaryResponse.clone().text())
  assert.match(packageSummaryResponse.headers.get('cache-control')||'',/no-store/)
  const summaryData=(await packageSummaryResponse.json()).data
  assert.deepEqual(summaryData.rate_capabilities,{
    manual:true,automatic:false,booking:false,tracking:false,amount_unit:'toman',currency:'IRT'
  })
  const shipment=summaryData.package_summary
  assert.equal(shipment.physical_units,2)
  assert.equal(shipment.measured_weight_grams,3200)
  assert.equal(shipment.fragile_units,2)
  assert.equal(shipment.lines[0].sku,'DZ-SHIP-QUOTE-CI')
  assert.equal(shipment.lines[0].revision,1)
  assert.equal(shipment.final_parcel_count,null)
  assert.equal(shipment.carrier_fee_toman,null)

  assert.equal((await (await newRequest()).json()).data.replayed,true)
  const quoteBody={carrier_name:'CI Carrier',service_name:'Standard delivery',
    source_reference:'CI-SHIP-REF-001',fee_toman:'25000',source_confirmed:true}
  const quotePath=ar+'/requests/'+id+'/quote'
  assert.equal((await send(quotePath,{method:'POST',body:quoteBody})).status,401)
  assert.equal((await send(quotePath,{method:'POST',cookie:adminCookie,
    body:{...quoteBody,source_confirmed:false}})).status,400)
  const q=await send(quotePath,{method:'POST',cookie:adminCookie,body:quoteBody})
  assert.equal(q.status,200,await q.clone().text())
  const first=(await q.json()).data
  assert.equal((await send(cr+'/current',{cookie:outsiderCookie})).status,200)
  assert.equal((await (await send(cr+'/current',{cookie:outsiderCookie})).json()).data,null)
  const cross=await send(cr+'/requests/'+id+'/accept',{
    method:'POST',cookie:outsiderCookie,
    body:{quote_id:first.id,expected_fee_toman:'25000'}
  })
  assert.equal(cross.status,404,'Other customers cannot accept this quote')
  const next=await send(quotePath,{method:'POST',cookie:adminCookie,
    body:{...quoteBody,source_reference:'CI-SHIP-REF-002',fee_toman:'34000'}})
  assert.equal(next.status,200,await next.clone().text())
  const second=(await next.json()).data
  const accept=(quote_id,expected_fee_toman)=>send(cr+'/requests/'+id+'/accept',{
    method:'POST',cookie,body:{quote_id,expected_fee_toman}})
  assert.equal((await accept(first.id,'25000')).status,409)
  assert.equal((await accept(second.id,'25000')).status,409)
  const accepted=await accept(second.id,'34000')
  assert.equal(accepted.status,200,await accepted.clone().text())
  assert.equal((await accepted.json()).data.advisory_total_toman,'1034000')
  assert.equal((await accept(second.id,'34000')).status,409)
  const current=(await (await send(cr+'/current',{cookie})).json()).data
  assert.equal(current.quote_accepted,true)
  assert.equal(current.payment_enabled,false)
  const proformaResponse=await send(proforma,{cookie})
  assert.equal(proformaResponse.status,200,await proformaResponse.clone().text())
  assert.match(proformaResponse.headers.get('cache-control')||'',/no-store/)
  const estimate=(await proformaResponse.json()).data
  assert.equal(estimate.review_ready,true)
  assert.equal(estimate.subtotal_toman,'1000000')
  assert.equal(estimate.shipping.fee_toman,'34000')
  assert.equal(estimate.indicative_total_toman,'1034000')
  assert.equal(estimate.lines.length,1)
  assert.equal(estimate.lines[0].quantity,2)
  assert.equal(estimate.payment_enabled,false)
  assert.equal(estimate.stock_reserved,false)
  assert.equal(estimate.taxes_calculated,false)
  assert.equal(estimate.order_creation_enabled,false)
  const outsiderEstimate=(await (await send(proforma,{cookie:outsiderCookie})).json()).data
  assert.equal(outsiderEstimate.lines.length,0)
  assert.equal(outsiderEstimate.shipping,null)
  assert.equal(outsiderEstimate.review_ready,false)
  // An updated package revision invalidates an accepted carrier quote,
  // even when the cart SKUs and prices are unchanged.
  const revised=await send(profilePath,{
    method:'PUT',cookie:adminCookie,
    body:{...profileBody,weight_grams:1700,expected_revision:1,
      verification_reference:'Warehouse measured CI box #002'}
  })
  assert.equal(revised.status,200,await revised.clone().text())
  assert.equal((await revised.json()).data.revision,2)
  assert.equal((await send(packageSummaryPath,{cookie:adminCookie})).status,409,
    'Old quote requests must not display new package data as if it were the original shipment')
  const packageStale=(await (await send(cr+'/current',{cookie})).json()).data
  assert.equal(packageStale.valid,false)
  assert.equal(packageStale.quote_accepted,false)
  const packageEstimate=(await (await send(proforma,{cookie})).json()).data
  assert.equal(packageEstimate.indicative_total_toman,null)
  assert.equal(packageEstimate.review_ready,false)
  await sql`UPDATE commerce_cart_items SET quantity=1 WHERE cart_id=${cart.id}`
  const stale=(await (await send(cr+'/current',{cookie})).json()).data
  assert.equal(stale.valid,false)
  assert.equal(stale.quote_accepted,false)
  const changedEstimate=(await (await send(proforma,{cookie})).json()).data
  assert.equal(changedEstimate.review_ready,false)
  assert.equal(changedEstimate.subtotal_toman,'500000')
  assert.equal(changedEstimate.indicative_total_toman,null)
  assert.equal(changedEstimate.shipping,null)
  assert.ok(changedEstimate.blockers.includes('shipping_quote_missing_stale_or_expired'))
  const newReq=await newRequest('shipping_test_request_key_2')
  assert.equal(newReq.status,200,await newReq.clone().text())
  const newId=(await newReq.json()).data.id
  // A new destination request replaces earlier requests for this customer.
  const destinationRequest=await send(cr+'/requests',{
    method:'POST',cookie,body:{request_key:'shipping_test_destination_key_3',province:'Alborz',city:'Karaj'}
  })
  assert.equal(destinationRequest.status,200,await destinationRequest.clone().text())
  const destinationId=(await destinationRequest.json()).data.id
  assert.equal((await send(ar+'/requests/'+newId+'/package-summary',{cookie:adminCookie})).status,409)
  assert.equal((await send(ar+'/requests/'+newId+'/quote',{
    method:'POST',cookie:adminCookie,body:quoteBody
  })).status,409)
  const destinationCurrent=(await (await send(cr+'/current',{cookie})).json()).data
  assert.equal(destinationCurrent.id,destinationId)
  assert.equal(destinationCurrent.city,'Karaj')
  assert.equal(destinationCurrent.quote_accepted,false)

  const expiredRes=await send(ar+'/requests/'+destinationId+'/quote',{
    method:'POST',cookie:adminCookie,body:{...quoteBody,source_reference:'CI-SHIP-REF-EXPIRED'}
  })
  assert.equal(expiredRes.status,200,await expiredRes.clone().text())
  const expiring=(await expiredRes.json()).data
  await sql`UPDATE commerce_checkout_shipping_quotes
    SET created_at=now()-interval '20 minutes',
      expires_at=now()-interval '1 minute'
    WHERE id=${expiring.id}::uuid`
  assert.equal((await send(cr+'/requests/'+destinationId+'/accept',{
    method:'POST',cookie,body:{quote_id:expiring.id,expected_fee_toman:'25000'}
  })).status,409,'Expired shipping offers must not be accepted')
  const expiredEstimate=(await (await send(proforma,{cookie})).json()).data
  assert.equal(expiredEstimate.review_ready,false)
  assert.equal(expiredEstimate.indicative_total_toman,null)
  assert.ok(expiredEstimate.blockers.includes('shipping_quote_missing_stale_or_expired'))
  await sql`UPDATE commerce_product_variants SET price_toman=600000
    WHERE id=${v.id}`
  const editedEstimate=(await (await send(proforma,{cookie})).json()).data
  assert.equal(editedEstimate.review_ready,false)
  assert.ok(editedEstimate.blockers.includes('cart_items_need_review'))
  assert.equal(editedEstimate.indicative_total_toman,null)
  const [orders]=await sql`SELECT COUNT(*)::integer AS total
    FROM commerce_orders WHERE customer_id=${c.id}`
  assert.equal(orders.total,0)
  assert.equal((await sql`SELECT stock_reserved FROM commerce_product_variants
    WHERE id=${v.id}`)[0].stock_reserved,0)
  console.log('PASS shipping and proforma: seller approval, private estimate, accepted fee, cart/price drift, expiry and no payment')
}finally{server?.kill('SIGTERM');await sql.end({timeout:1})}
