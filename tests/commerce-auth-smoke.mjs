import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
const port=3113, base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['.output/server/index.mjs'],{
  env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATABASE_URL:'',ADMIN_EMAIL:'',ADMIN_PASSWORD_HASH:'',ADMIN_SESSION_SECRET:''},
  stdio:'ignore',
});
try {
 let ready=false;
 for(let i=0;i<100;i++) {
   try { if((await fetch(base+'/api/admin/session')).ok) { ready=true;break; } }
   catch { /* Startup */ }
   await new Promise(r=>setTimeout(r,100));
 }
 assert.ok(ready,'Build first: npm run build');
 const session=await fetch(base+'/api/admin/session');
 assert.deepEqual(await session.json(),{authenticated:false});
 const privateGet=await fetch(base+'/api/admin/products');
 assert.equal(privateGet.status,401);
 const privateWrite=await fetch(base+'/api/admin/products',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 assert.equal(privateWrite.status,401);
 const publicResponse=await fetch(base+'/api/products');
 assert.equal(publicResponse.status,503,'Public API should fail closed without DATABASE_URL');
 console.log('Commerce API unauthenticated smoke checks passed');
} finally { server.kill('SIGTERM'); }
