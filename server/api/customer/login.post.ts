import { createError, getRequestIP, readBody } from 'h3';
import type { QueryResultRow } from 'pg';
import { getDatabase } from '../../utils/database';
import { assertSameOrigin, validateCustomerCredentials, verifyPassword, issueCustomerSession } from '../../utils/customer-auth';
interface RecordRow extends QueryResultRow {id:string;email:string;display_name:string;email_verified:boolean;password_hash:string}
const attempts=new Map<string,{count:number;expires:number}>();
export default defineEventHandler(async(event)=>{
  assertSameOrigin(event);
  const ip=getRequestIP(event) || 'unknown',now=Date.now(),prev=attempts.get(ip);
  if (prev && prev.expires>now && prev.count>=8)
    throw createError({statusCode:429,statusMessage:'Too many attempts; try again later'});
  const {email,password}=validateCustomerCredentials(await readBody(event));
  const found=await getDatabase().query<RecordRow>(
    'SELECT id,email,display_name,email_verified,password_hash FROM store_customers WHERE email=$1 LIMIT 1',[email]);
  const record=found.rows[0];
  if (!record || !(await verifyPassword(password,record.password_hash))) {
    attempts.set(ip,{count:prev&&prev.expires>now?prev.count+1:1,expires:prev&&prev.expires>now?prev.expires:now+15*60*1000});
    throw createError({statusCode:401,statusMessage:'Invalid email or password'});
  }
  attempts.delete(ip);
  await issueCustomerSession(event,record.id);
  return {customer:{id:record.id,email:record.email,display_name:record.display_name,email_verified:record.email_verified}};
});
