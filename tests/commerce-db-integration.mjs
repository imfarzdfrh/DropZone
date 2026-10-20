import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';

if (!process.env.DATABASE_URL) throw Error('DATABASE_URL required for commerce database integration test');
const port=3114, base='http://127.0.0.1:'+port;
const password='example-test-admin-password-only-123456';
const salt='9c6ad9fae6eb969488855dd715681934b805aae187e4a1a2';
const hash=scryptSync(password,salt,64).toString('hex');
const slug='ci-gaming-desktop-'+Date.now();
const server=spawn(process.execPath,['.output/server/index.mjs'], {
 env:{...process.env, PORT:String(port),HOST:'127.0.0.1', NUXT_PUBLIC_CATALOG_MODE:'live',
 ADMIN_EMAIL:'admin@dropzone.example', ADMIN_PASSWORD_HASH:'scrypt:'+salt+':'+hash,
 ADMIN_SESSION_SECRET:'ci-integration-test-secret-with-at-least-32-bytes'},
 stdio:'ignore',
});
async function request(path, method='GET', body, cookie) {
 const response=await fetch(base+path,{method,headers:{
   ...(body?{'Content-Type':'application/json'}:{}),...(cookie?{'Cookie':cookie}:{})
 },...(body?{body:JSON.stringify(body)}:{})});
 let data;
 try { data=await response.json(); } catch { data=null; }
 return {response,data};
}
try {
 let ready=false;
 for(let i=0;i<100;i++) {
   try {if((await fetch(base+'/api/admin/session')).ok){ready=true;break;}}
   catch { /* Starting */ }
   await new Promise(resolve=>setTimeout(resolve,150));
 }
 assert.ok(ready,'Build Nuxt before running integration test');
 const unauthorized=await request('/api/admin/products');
 assert.equal(unauthorized.response.status,401);
 const logged=await request('/api/admin/login','POST',{
   email:'admin@dropzone.example',password,
 });
 assert.equal(logged.response.status,200,'Admin login should succeed');
 const cookie=(logged.response.headers.get('set-cookie') || '').split(';')[0];
 assert.ok(cookie.startsWith('dz_admin_session='),'Missing HttpOnly signed admin cookie');
 const item={
   slug,sku:null,nameEn:'CI Gaming Desktop',nameFa:'سیستم گیمینگ آزمایشی CI',
   summaryEn:'Example product for automated integration tests',
   summaryFa:'محصول آزمایشی برای تست پایگاه داده',
   descriptionEn:'Not a real product and cannot be ordered.',
   descriptionFa:'این کالا فقط برای تست خودکار است و امکان سفارش ندارد.',
   category:'computers',subcategory:'desktops',kind:'physical',imageUrl:'/images/catalog/pc.svg',
   currency:'IRR',priceMinor:4500000,stock:3,status:'draft',
 };
 const draft=await request('/api/admin/products','POST',item,cookie);
 assert.equal(draft.response.status,200,JSON.stringify(draft.data));
 assert.ok(Number.isSafeInteger(draft.data.id));
 assert.equal(draft.data.status,'draft');
 const publicDraft=await request('/api/products/'+slug);
 assert.equal(publicDraft.response.status,404,'Draft must remain private');
 const allDraft=await request('/api/products');
 assert.equal(allDraft.response.status,200);
 assert.ok(!allDraft.data.some(p=>p.slug===slug));
 const publish=await request('/api/admin/products/'+draft.data.id,'PUT',{...item,status:'published'},cookie);
 assert.equal(publish.response.status,200,JSON.stringify(publish.data));
 const publicItem=await request('/api/products/'+slug);
 assert.equal(publicItem.response.status,200);
 assert.equal(publicItem.data.stock,3);
 assert.equal(publicItem.data.price,4500000);
 assert.equal(publicItem.data.nameFa,item.nameFa);
 assert.equal(publicItem.data.currency,'IRR');
 const allPublished=await request('/api/products');
 assert.ok(allPublished.data.some(p=>p.slug===slug),'Published product missing from public catalog');
 const illegalRename=await request('/api/admin/products/'+draft.data.id,'PUT',{...item,slug:slug+'-changed',status:'published'},cookie);
 assert.equal(illegalRename.response.status,404,'Published URL must not be changed by API');
 const unsignedUpdate=await request('/api/admin/products/'+draft.data.id,'PUT',{...item,status:'draft'});
 assert.equal(unsignedUpdate.response.status,401);
 const html=await fetch(base+'/fa/product/'+slug);
 assert.equal(html.status,200,'Persian SSR product should be accessible');
 const markup=await html.text();
 assert.match(markup,/سیستم گیمینگ آزمایشی CI/);
 assert.match(markup,/noindex,follow/);
 console.log('PostgreSQL commerce integration: admin auth, draft, publish, SSR, and authorization passed');
} finally {
 server.kill('SIGTERM');
}
