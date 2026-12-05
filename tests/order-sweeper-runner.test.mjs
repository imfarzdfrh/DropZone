import assert from 'node:assert/strict'
import test from 'node:test'
import { sweeperConfig, parseSweepResponse, runSweeper } from '../scripts/order-sweeper-runner.mjs'

const env={ DROPZONE_SWEEPER_ORIGIN:'http://127.0.0.1:3000',DROPZONE_INTERNAL_SWEEPER_SECRET:'x'.repeat(32) }
const config=sweeperConfig(env)
const payload=(data={})=>({payment_enabled:false,data:{examined:1,expired_orders:1,reconciliation_required:0,remaining_possible:false,...data}})
const reply=data=>({ok:true,json:async()=>payload(data)})

test('scheduler rejects insecure remote URLs, credentials, paths and bad secrets',()=>{
  for (const origin of ['http://example.test','https://user:pass@example.test','https://example.test/path','https://example.test/?q=1','https://example.test/#fragment'])
    assert.throws(()=>sweeperConfig({...env,DROPZONE_SWEEPER_ORIGIN:origin}))
  for (const secret of ['short','x'.repeat(513),'x'.repeat(32)+'\n'])
    assert.throws(()=>sweeperConfig({...env,DROPZONE_INTERNAL_SWEEPER_SECRET:secret}))
  assert.throws(()=>sweeperConfig({...env,DROPZONE_SWEEPER_MAX_BATCHES:'6'}))
  assert.equal(sweeperConfig({...env,DROPZONE_SWEEPER_ORIGIN:'https://example.test'}).maxBatches,3)
})

test('runner uses bounded calls, no redirects and authenticated POST',async()=>{
  let calls=0
  const report=await runSweeper(config,async(url,options)=>{
    assert.equal(url,config.endpoint)
    assert.equal(options.method,'POST')
    assert.equal(options.redirect,'error')
    assert.equal(options.headers.Authorization,'Bearer '+config.secret)
    calls++
    return reply({remaining_possible:calls===1})
  })
  assert.equal(calls,2)
  assert.equal(report.expired_orders,2)
  assert.equal(report.outcome,'complete')
})

test('runner stops on reconciliation, stalled progress or batch limit',async()=>{
  for(const [data,outcome,batches] of [
    [{examined:1,expired_orders:0,reconciliation_required:1,remaining_possible:true},'reconciliation_required',1],
    [{examined:1,expired_orders:0,remaining_possible:true},'no_progress',1],
    [{remaining_possible:true},'backlog',3],
  ]){
    const result=await runSweeper(config,async()=>reply(data))
    assert.equal(result.outcome,outcome)
    assert.equal(result.batches,batches)
  }
})

test('unexpected response and transport failures fail closed',async()=>{
  for(const response of [null,{...payload(),payment_enabled:true},payload({examined:0}),payload({expired_orders:1.5}),payload({examined:51})])
    assert.throws(()=>parseSweepResponse(response))
  await assert.rejects(runSweeper(config,async()=>({ok:false})))
  await assert.rejects(runSweeper(config,async()=>{throw new Error('network error')}))
})
