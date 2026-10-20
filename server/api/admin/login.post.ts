import { createError, getRequestIP, readBody } from 'h3';
import { assertSameOrigin, checkCredentials, setAdminSession } from '../../utils/admin-session';
const attempts = new Map<string, { count: number; resetAt: number }>();
export default defineEventHandler(async (event) => {
 assertSameOrigin(event);
 const ip=getRequestIP(event) || 'unknown', now=Date.now(), prev=attempts.get(ip);
 if (prev && prev.resetAt > now && prev.count >= 7)
   throw createError({ statusCode: 429, statusMessage: 'Too many login attempts' });
 const body=await readBody(event);
 const valid=await checkCredentials(body?.email,body?.password);
 if (!valid) {
   attempts.set(ip,{ count:prev && prev.resetAt>now ? prev.count+1 : 1, resetAt:prev && prev.resetAt>now ? prev.resetAt : now+15*60*1000 });
   throw createError({ statusCode:401,statusMessage:'Invalid credentials' });
 }
 attempts.delete(ip);
 setAdminSession(event);
 return {ok:true};
});
