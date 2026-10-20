import { readCustomer } from '../../utils/customer-auth';
export default defineEventHandler(async(event)=>({customer:await readCustomer(event)}));
