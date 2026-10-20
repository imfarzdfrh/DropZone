import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import pg from 'pg';

if(!process.env.DATABASE_URL) throw Error('DATABASE_URL needed for browser checkout smoke test');
const port=3117, base='http://127.0.0.1:'+port;
const token=Date.now().toString(36),slug='ci-ui-monitor-'+token,name='CI UI Monitor '+token;
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
let browser;
await db.connect();
try {
 await db.query(
 "INSERT INTO store_products(slug,sku,name_en,name_fa,summary_en,summary_fa,category,subcategory,kind,image_url,currency,price_minor,stock,status)"+
 " VALUES($1,$2,$3,'مانیتور تست رابط','UI test product','محصول آزمایشی','monitors','gaming-monitors','physical','/images/catalog/monitor.svg','IRR',1250000,5,'published')",
 [slug,slug,name]);
 const server=spawn(process.execPath,['.output/server/index.mjs'],{
   env:{...process.env,PORT:String(port),HOST:'127.0.0.1',NUXT_PUBLIC_CATALOG_MODE:'live',CUSTOMER_REGISTRATION_ENABLED:'true'},
   stdio:'ignore',
 });
 try {
  let ready=false;
  for(let i=0;i<100;i++){
   try{if((await fetch(base+'/api/products')).ok){ready=true;break;}}catch { /* Startup */ }
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(ready,'Production server did not start');
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/shop?category=monitors');
  const card=page.locator('.product-card').filter({hasText:name});
  await card.waitFor();
  await card.getByRole('button',{name:'Add '+name+' to cart'}).click();
  await page.getByRole('link',{name:'Shopping cart'}).click();
  await page.waitForURL('**/cart');
  await page.getByRole('heading',{name:'Your shopping cart'}).waitFor();
  await page.getByText(name,{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Save unpaid quote'}).click();
  await page.waitForURL('**/customer/login?next=/cart');
  await page.getByRole('link',{name:'New customer? Create an account'}).click();
  await page.waitForURL('**/customer/register');
  await page.locator('input[autocomplete=name]').fill('Test Customer');
  await page.locator('input[type=email]').fill('ci-ui-'+token+'@example.test');
  await page.locator('input[type=password]').fill('ci-dedicated-password-1234');
  await page.getByRole('button',{name:'Create account'}).click();
  await page.waitForURL('**/cart');
  await page.getByRole('button',{name:'Save unpaid quote'}).click();
  await page.getByRole('heading',{name:'Quote saved'}).waitFor();
  await page.getByRole('link',{name:'View my quotes'}).click();
  await page.waitForURL('**/customer/quotes');
  await page.getByRole('heading',{name:'My saved quotes'}).waitFor();
  await page.getByText(name,{exact:false}).first().waitFor();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  assert.equal(overflow,false,'Mobile horizontal overflow');
  assert.deepEqual(errors,[],'Browser runtime errors');
  console.log('Customer UI signup → live cart → unpaid quote → history browser smoke passed');
 } finally {
  if(browser) await browser.close();
  server.kill('SIGTERM');
 }
} finally {await db.end();}
