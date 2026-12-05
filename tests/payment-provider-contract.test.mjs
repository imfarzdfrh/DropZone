import assert from 'node:assert/strict'
import test from 'node:test'
import { providerAmountFromToman,matchesProviderAmount,livePaymentCapabilities } from '../server/utils/payment-provider-contract.ts'

test('amount conversion preserves exact integer strings in toman and rial',()=>{
  assert.deepEqual(providerAmountFromToman('125000','toman'),{unit:'toman',value:'125000'})
  assert.deepEqual(providerAmountFromToman('125000','rial'),{unit:'rial',value:'1250000'})
  assert.deepEqual(providerAmountFromToman('900000000020000000','rial'),{unit:'rial',value:'9000000000200000000'})
})
test('invalid amounts and unknown units fail closed',()=>{
  for(const amount of ['0','01','-1','1.2','1e5',' 10','900000000020000001',100,null,undefined])
    assert.throws(()=>providerAmountFromToman(amount,'toman'))
  assert.throws(()=>providerAmountFromToman('100','USD'))
})
test('observed provider amount must match exact value and configured unit',()=>{
  assert.equal(matchesProviderAmount('125000',{unit:'rial',value:'1250000'},'rial'),true)
  for(const amount of [{unit:'toman',value:'1250000'},{unit:'rial',value:'125000'},
    {unit:'rial',value:1250000},{unit:'rial',value:'01250000'},null,[],{unit:'rial',value:'1250000',currency:'USD'}])
    assert.equal(matchesProviderAmount('125000',amount,'rial'),false)
})
test('contract never advertises an implemented live provider or enabled payment',()=>{
  assert.ok(Object.values(livePaymentCapabilities).every(value=>value===false))
})
