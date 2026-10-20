import { createHmac, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { createError, getCookie, setCookie, deleteCookie, getRequestHeader, getRequestURL, type H3Event } from 'h3';
const scrypt = promisify(scryptCb);
const cookieName = 'dz_admin_session';
const sessionDuration = 8 * 3600;
function secret() {
 const value = process.env.ADMIN_SESSION_SECRET || '';
 if (value.length < 32) throw createError({ statusCode: 503, statusMessage: 'Admin auth is not configured' });
 return value;
}
function sign(text: string) { return createHmac('sha256', secret()).update(text).digest('hex'); }
function equal(a: string, b: string) {
 if (!/^[0-9a-f]{64}$/.test(a) || !/^[0-9a-f]{64}$/.test(b)) return false;
 return timingSafeEqual(Buffer.from(a,'hex'), Buffer.from(b,'hex'));
}
export function assertSameOrigin(event: H3Event) {
 const origin = getRequestHeader(event,'origin');
 if (origin && origin !== getRequestURL(event).origin)
   throw createError({ statusCode: 403, statusMessage: 'Cross-site request blocked' });
}
export async function checkCredentials(email: unknown,password: unknown) {
 const expected=process.env.ADMIN_EMAIL, stored=process.env.ADMIN_PASSWORD_HASH;
 if (!expected || !stored || !process.env.ADMIN_SESSION_SECRET)
   throw createError({ statusCode: 503, statusMessage: 'Admin auth is not configured' });
 if (typeof email !== 'string' || typeof password !== 'string' || password.length > 512) return false;
 const parts=stored.split(':');
 const salt=parts[1] || '', hex=parts[2] || '';
 if (parts.length !== 3 || parts[0] !== 'scrypt' ||
   !/^[a-f0-9]{48}$/.test(salt) || !/^[a-f0-9]{128}$/.test(hex))
   throw createError({ statusCode: 503, statusMessage: 'Invalid admin password configuration' });
 const hash=(await scrypt(password,salt,64)) as Buffer;
 return timingSafeEqual(hash,Buffer.from(hex,'hex')) && email.trim().toLowerCase() === expected.trim().toLowerCase();
}
export function isAdmin(event: H3Event): boolean {
 const cookie=getCookie(event,cookieName);
 if (!cookie) return false;
 const [payload,signature]=cookie.split('.');
 if (!payload || !signature || !equal(signature,sign(payload))) return false;
 try {
   const [version,expiry]=Buffer.from(payload,'base64url').toString('utf8').split(':');
   const now=Math.floor(Date.now()/1000), exp=Number(expiry);
   return version==='v1' && /^[0-9]+$/.test(expiry || '') && exp>now && exp<=now+sessionDuration;
 } catch { return false; }
}
export function requireAdmin(event: H3Event) {
 if (!isAdmin(event)) throw createError({ statusCode: 401, statusMessage: 'Administrator login required' });
}
export function setAdminSession(event: H3Event) {
 const payload=Buffer.from('v1:'+(Math.floor(Date.now()/1000)+sessionDuration)).toString('base64url');
 setCookie(event,cookieName,payload+'.'+sign(payload),{
   httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:sessionDuration,
 });
}
export function clearAdminSession(event: H3Event) {
 deleteCookie(event,cookieName,{path:'/',sameSite:'strict',secure:process.env.NODE_ENV==='production'});
}
