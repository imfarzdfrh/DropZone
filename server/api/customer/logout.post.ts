import { assertSameOrigin, revokeCustomerSession } from '../../utils/customer-auth';
export default defineEventHandler(async(event)=>{assertSameOrigin(event);await revokeCustomerSession(event);return {ok:true};});
