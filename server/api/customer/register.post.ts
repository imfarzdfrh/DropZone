import { createError, readBody } from 'h3';
import { getDatabase } from '../../utils/database';
import { assertSameOrigin, validateCustomerCredentials, hashPassword, issueCustomerSession, randomUUID } from '../../utils/customer-auth';
export default defineEventHandler(async(event)=>{
  assertSameOrigin(event);
  if (process.env.CUSTOMER_REGISTRATION_ENABLED !== 'true')
    throw createError({statusCode:503,statusMessage:'Registration is not enabled'});
  const {email,password,name}=validateCustomerCredentials(await readBody(event),true);
  const passwordHash=await hashPassword(password);
  const id=randomUUID();
  try {
    await getDatabase().query('INSERT INTO store_customers(id,email,display_name,password_hash) VALUES($1,$2,$3,$4)',
      [id,email,name,passwordHash]);
  } catch(e:unknown) {
    if (typeof e==='object' && e && 'code' in e && e.code==='23505')
      throw createError({statusCode:409,statusMessage:'Account already exists'});
    throw e;
  }
  await issueCustomerSession(event,id);
  return {customer:{id,email,display_name:name,email_verified:false}};
});
