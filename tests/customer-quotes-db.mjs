import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import pg from 'pg';

if(!process.env.DATABASE_URL) throw Error('DATABASE_URL is required');
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
const port=3115,base='http://127.0.0.1:'+port,unique=Date.now().toString(36);
const server=spawn(process.execPath,['.output/server/index.mjs'],{
 env:{...process.env,PORT:String(port),HOST:'127.0.0.1',CUSTOMER_REGISTRATION_ENABLED:'true',NUXT_PUBLIC_CATALOG_MODE:'live'},stdio:'ignore'
});
async function call(route,method='GET',body,cookie){
 const res=await fetch(base+route,{method,headers:{
  ...(body?{'Content-Type':'application/json'}:{}),...(cookie?{'Cookie':cookie}:{})
 },...(body?{body:JSON.stringify(body)}:{})});
 let data;try{data=await res.json();}catch{data={};}
 return {res,data};
}
try {
 await db.connect();
 let ready=false;
 for(let i=0;i<100;i++){
   try{if((await fetch(base+'/api/customer/me')).status===200){ready=true;break;}}catch { /* Startup */ }
   await new Promise(r=>setTimeout(r,100));
 }
 assert.ok(ready,'Build server first');
 const email='ci-buyer-'+unique+'@example.test',password='sample-private-password-123456';
 const signup=await call('/api/customer/register','POST',{email,password,displayName:'CI Buyer'});
 assert.equal(signup.res.status,200,JSON.stringify(signup.data));
 assert.equal(signup.data.customer.email,email);
 assert.equal(signup.data.customer.email_verified,false);
 const cookie=(signup.res.headers.get('set-cookie')||'').split(';')[0];
 assert.ok(cookie.startsWith('dz_customer_session='));
 const users=await db.query('SELECT password_hash FROM store_customers WHERE email=$1',[email]);
 assert.match(users.rows[0].password_hash,/^scrypt:/);
 assert.ok(!users.rows[0].password_hash.includes(password));
 assert.equal((await call('/api/customer/me','GET',undefined,cookie)).data.customer.email,email);
 assert.equal((await call('/api/customer/register','POST',{email,password,displayName:'Same'})).res.status,409);
 assert.equal((await call('/api/customer/login','POST',{email,password:'bad-password'})).res.status,401);

 const slug='ci-quote-'+unique;
 const product=await db.query(
 "INSERT INTO store_products(slug,sku,name_en,name_fa,summary_en,summary_fa,category,subcategory,kind,image_url,currency,price_minor,stock,status) "+
 "VALUES($1,$2,'CI Real Monitor','مانیتور تست','Test product','کالای تست','monitors','gaming-monitors','physical','/images/catalog/monitor.svg','IRR',5500000,4,'published') RETURNING id",
 [slug,slug]);
 const productId=Number(product.rows[0].id),requestId=randomUUID();
 const body={requestId,items:[{productId,quantity:2}],total:1,currency:'USD'};
 assert.equal((await call('/api/order-quotes','POST',body)).res.status,401);
 const saved=await call('/api/order-quotes','POST',body,cookie);
 assert.equal(saved.res.status,200,JSON.stringify(saved.data));
 assert.equal(String(saved.data.subtotal_minor),'11000000');
 assert.equal(saved.data.currency,'IRR');
 assert.equal(saved.data.paymentEnabled,false);
 assert.equal(saved.data.reused,false);
 const duplicate=await call('/api/order-quotes','POST',body,cookie);
 assert.equal(duplicate.res.status,200);
 assert.equal(duplicate.data.id,saved.data.id);
 assert.equal(duplicate.data.reused,true);
 assert.equal((await call('/api/order-quotes','POST',{requestId:randomUUID(),items:[{productId,quantity:99}]},cookie)).res.status,400);
 assert.equal((await call('/api/order-quotes','POST',{requestId:randomUUID(),items:[{productId,quantity:8}]},cookie)).res.status,409);
 assert.equal((await db.query('SELECT stock FROM store_products WHERE id=$1',[productId])).rows[0].stock,4);
 const quotes=await call('/api/order-quotes','GET',undefined,cookie);
 assert.equal(quotes.res.status,200);
 const listed=quotes.data.find(q=>q.id===saved.data.id);
 assert.equal(listed.lines[0].quantity,2);
 assert.equal(listed.lines[0].nameFa,'مانیتور تست');

 const other=await call('/api/customer/register','POST',{
  email:'ci-other-'+unique+'@example.test',password:'second-customer-password-1234',displayName:'Other'});
 assert.equal(other.res.status,200);
 const otherCookie=(other.res.headers.get('set-cookie')||'').split(';')[0];
 assert.ok((await call('/api/order-quotes','GET',undefined,otherCookie)).data.every(q=>q.id!==saved.data.id));
 assert.equal((await call('/api/customer/logout','POST',{},cookie)).res.status,200);
 assert.equal((await call('/api/customer/me','GET',undefined,cookie)).data.customer,null);
 const relogin=await call('/api/customer/login','POST',{email,password});
 assert.equal(relogin.res.status,200);
 const newCookie=(relogin.res.headers.get('set-cookie')||'').split(';')[0];
 assert.notEqual(cookie,newCookie);
 assert.equal((await call('/api/order-quotes','GET',undefined,newCookie)).res.status,200);
 console.log('Customer registration, login, quote pricing, idempotency, isolation and logout PASS');
} finally {server.kill('SIGTERM');await db.end().catch(()=>{});}
