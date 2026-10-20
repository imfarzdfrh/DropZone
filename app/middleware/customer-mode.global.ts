/** Never expose demo wallets or pretend demo accounts are authenticated in live catalog mode. */
export default defineNuxtRouteMiddleware((to)=>{
  if (useRuntimeConfig().public.catalogMode !== 'live') return;
  if (to.path === '/login') return navigateTo('/customer/login');
  if (to.path === '/signup') return navigateTo('/customer/register');
  if (to.path === '/account' || to.path.startsWith('/account/')) return navigateTo('/customer/quotes');
});
