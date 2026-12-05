import test from 'node:test'
import assert from 'node:assert/strict'
import { privateApiResponse,hasProxyIndicators } from '../server/utils/api-response-policy.ts'
test('private APIs and unknown routes are never cacheable by default',()=>{
  for(const path of ['/api/v1/admin/products','/api/v1/admin/auth/session','/api/v1/customer/profile','/api/v1/cart','/api/v1/checkout/proforma','/api/v1/sandbox/notifications','/api/v1/internal/orders/sweep-expired','/api/v1/health/ready','/api/v1/new-route','/api/v1'])
    assert.equal(privateApiResponse(path,'GET'),true,path)
})
test('only explicit public catalog and media reads retain their cache policy',()=>{
  for(const path of ['/api/v1/brands','/api/v1/categories','/api/v1/products','/api/v1/products/game','/api/v1/products/deals','/api/v1/product-media/cover.webp','/api/v1/setup/parts']){
    assert.equal(privateApiResponse(path,'GET'),false,path)
    assert.equal(privateApiResponse(path,'HEAD'),false,path)
    assert.equal(privateApiResponse(path,'POST'),true,path)
  }
  assert.equal(privateApiResponse('/api/v1/products/game/private','GET'),true)
  assert.equal(privateApiResponse('/api/v10/products','GET'),false)
  assert.equal(privateApiResponse('/admin','GET'),false)
})
test('sandbox proxy indicators are detected without trusting forwarded addresses',()=>{
  for(const name of ['forwarded','x-forwarded-for','x-forwarded-host','x-forwarded-proto','via','x-real-ip'])
    assert.equal(hasProxyIndicators({[name]:'127.0.0.1'}),true)
  assert.equal(hasProxyIndicators({host:'localhost:3000',origin:'http://localhost:3000'}),false)
})
