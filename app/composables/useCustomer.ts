interface CustomerIdentity {id:string;email:string;display_name:string;email_verified:boolean}
export function useCustomer() {
 const user=useState<CustomerIdentity|null>('dz-real-customer',()=>null);
 const ready=useState('dz-real-customer-ready',()=>false);
 const active=useState('dz-real-customer-loading',()=>false);
 async function refresh() {
   if (active.value) return;
   active.value=true;
   try {const data=await $fetch<{customer:CustomerIdentity|null}>('/api/customer/me'); user.value=data.customer;}
   catch {user.value=null;}
   finally {ready.value=true;active.value=false;}
 }
 async function login(email:string,password:string) {
   const response=await $fetch<{customer:CustomerIdentity}>('/api/customer/login',{method:'POST',body:{email,password}});
   user.value=response.customer;
   ready.value=true;
 }
 async function register(email:string,password:string,displayName:string) {
   const response=await $fetch<{customer:CustomerIdentity}>('/api/customer/register',{method:'POST',body:{email,password,displayName}});
   user.value=response.customer;
   ready.value=true;
 }
 async function logout() {
   try {await $fetch('/api/customer/logout',{method:'POST'});}
   finally {user.value=null;ready.value=true;}
 }
 onMounted(()=>{ if (!ready.value) void refresh(); });
 return {user,ready,refresh,login,register,logout};
}
