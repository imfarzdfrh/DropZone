import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { createError, deleteCookie, getCookie, setCookie, type H3Event } from 'h3';
import { getDatabase } from './database';
import { assertSameOrigin } from './admin-session';
import type { QueryResultRow } from 'pg';

const scrypt = promisify(scryptCallback);
const cookieName='dz_customer_session';
const sessionSeconds=7*24*60*60;
export interface Customer {
  id: string;
  email: string;
  display_name: string;
  email_verified: boolean;
}
interface CustomerRow extends QueryResultRow, Customer { password_hash: string }
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
const identity=(row:Customer):Customer=>({id:row.id,email:row.email,display_name:row.display_name,email_verified:row.email_verified});
export function validateCustomerCredentials(body:unknown,register=false) {
  if (!body || typeof body!=='object' || Array.isArray(body))
    throw createError({statusCode:400,statusMessage:'Invalid request'});
  const value=body as Record<string,unknown>;
  if (typeof value.email!=='string' || typeof value.password!=='string')
    throw createError({statusCode:400,statusMessage:'Email and password are required'});
  const email=value.email.trim().toLowerCase(), password=value.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 || email.length<5 ||
      password.length< (register?12:1) || password.length>256)
    throw createError({statusCode:400,statusMessage:'Invalid email or password length'});
  const name=typeof value.displayName==='string' ? value.displayName.trim() : '';
  if (register && (!name || name.length>100))
    throw createError({statusCode:400,statusMessage:'Display name required (1-100 characters)'});
  return {email,password,name};
}
export async function hashPassword(password:string) {
  const salt=randomBytes(16).toString('hex');
  const hashed=(await scrypt(password,salt,64)) as Buffer;
  return 'scrypt:'+salt+':'+hashed.toString('hex');
}
export async function verifyPassword(password:string,encoded:string) {
  const [algo,salt,expected]=encoded.split(':');
  if (algo!=='scrypt' || !salt || !expected || !/^[0-9a-f]{32}$/.test(salt) || !/^[0-9a-f]{128}$/.test(expected)) return false;
  const actual=(await scrypt(password,salt,64)) as Buffer;
  return timingSafeEqual(actual,Buffer.from(expected,'hex'));
}
export async function issueCustomerSession(event:H3Event,customerId:string) {
  const token=randomBytes(32).toString('base64url');
  const expiresAt=new Date(Date.now()+sessionSeconds*1000);
  await getDatabase().query('INSERT INTO store_customer_sessions(token_hash,customer_id,expires_at) VALUES($1,$2,$3)',
    [digest(token),customerId,expiresAt]);
  setCookie(event,cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:sessionSeconds});
}
export async function readCustomer(event:H3Event):Promise<Customer|null> {
  const token=getCookie(event,cookieName);
  if (!token || !/^[\w-]{40,100}$/.test(token)) return null;
  const result=await getDatabase().query<CustomerRow>(
    'SELECT u.id,u.email,u.display_name,u.email_verified,u.password_hash FROM store_customer_sessions s JOIN store_customers u ON u.id=s.customer_id WHERE s.token_hash=$1 AND s.expires_at>now() LIMIT 1',
    [digest(token)]);
  return result.rows[0] ? identity(result.rows[0]) : null;
}
export async function requireCustomer(event:H3Event):Promise<Customer> {
  const user=await readCustomer(event);
  if (!user) throw createError({statusCode:401,statusMessage:'Sign in required'});
  return user;
}
export async function revokeCustomerSession(event:H3Event) {
  const token=getCookie(event,cookieName);
  if (token) await getDatabase().query('DELETE FROM store_customer_sessions WHERE token_hash=$1',[digest(token)]);
  deleteCookie(event,cookieName,{path:'/',secure:process.env.NODE_ENV==='production',sameSite:'lax'});
}
export { randomUUID, assertSameOrigin };
