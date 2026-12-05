import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync,readFileSync } from 'node:fs'
import { join,relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('../server/api/v1/',import.meta.url))
function walk(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=join(dir,entry.name)
    return entry.isDirectory()?walk(path):[path]
  })
}
const publicReads=new Set(['brands/index.get.ts','categories/index.get.ts','products/index.get.ts',
  'products/[slug].get.ts','products/deals.get.ts','product-media/[name].get.ts','setup/parts.get.ts','health/ready.get.ts'])
const authWithoutSession=new Set(['customer/auth/signup.post.ts','customer/auth/login.post.ts',
  'customer/auth/logout.post.ts','customer/auth/reset/request.post.ts','customer/auth/reset/complete.post.ts',
  'customer/auth/verify/complete.post.ts'])
const adminWithoutSession=new Set(['admin/auth/login.post.ts','admin/auth/logout.post.ts'])
const sandboxAdmin=/^admin\/(?:sandbox\/|(?:orders|products)\/\[id\]\/(?:fulfillment-rehearsal|return-rehearsal|shipment-rehearsal(?:-event)?|simulated-refunds|synthetic-licenses)\.)/
const routes=walk(root).filter(path=>path.endsWith('.ts'))
const invokes=(source,name)=>new RegExp('\\b'+name+'\\s*\\(\\s*event\\b').test(source)
test('every API route is classified and protected routes call their expected guards',()=>{
  assert.ok(routes.length>0)
  for(const path of routes){
    const route=relative(root,path).split('\\').join('/')
    const source=readFileSync(path,'utf8')
    const method=/\.(get|post|patch|put|delete)\.ts$/.exec(route)?.[1]
    assert.ok(method,'Unclassified HTTP method: '+route)
    const write=method!=='get'
    const guard=name=>assert.ok(invokes(source,name),route+' missing '+name)
    if(publicReads.has(route)){assert.equal(write,false,route);continue}
    if(route.startsWith('admin/')){
      if(!adminWithoutSession.has(route))guard('requireAdmin')
      if(write)guard('requireAdminOrigin')
      if(sandboxAdmin.test(route))guard('requireOrderSandbox')
    }else if(route.startsWith('sandbox/')||route.startsWith('customer/')||route.startsWith('checkout/')){
      assert.match(source,/\brequireAuthEnabled\s*\(/,route)
      if(!authWithoutSession.has(route))guard('requireCustomer')
      if(write)guard('requireCustomerOrigin')
      if(route.startsWith('sandbox/'))guard('requireOrderSandbox')
    }else if(route.startsWith('cart/')){
      guard('noStore')
      if(write)guard('requireCartOrigin')
      assert.match(source,/\bcartSession\s*\(\s*event\b/,route)
    }else if(route==='internal/orders/sweep-expired.post.ts'){
      assert.match(source,/DROPZONE_INTERNAL_SWEEPER_ENABLED/,route)
      assert.match(source,/DROPZONE_INTERNAL_SWEEPER_SECRET/,route)
      assert.match(source,/timingSafeEqual\(expected,supplied\)/,route)
    }else assert.fail('API route requires a security classification: '+route)
  }
})
