// Cache policy only; never grants authorization.
const publicReadRoutes=[
  /^\/api\/v1\/brands\/?$/,
  /^\/api\/v1\/categories\/?$/,
  /^\/api\/v1\/products(?:\/[^/]+)?\/?$/,
  /^\/api\/v1\/product-media\/[^/]+\/?$/,
  /^\/api\/v1\/setup\/parts\/?$/,
]
export function privateApiResponse(pathname:string,method:string):boolean{
  if(pathname!=='/api/v1'&&!pathname.startsWith('/api/v1/'))return false
  return !(['GET','HEAD'].includes(method)&&publicReadRoutes.some(route=>route.test(pathname)))
}
// An isolated sandbox must be accessed directly, not through a reverse proxy.
// These signals are defense in depth, not proof that no proxy exists.
export function hasProxyIndicators(headers:Record<string,string|undefined>):boolean{
  return Object.keys(headers).some(name=>name==='forwarded'||name.startsWith('x-forwarded-')||name==='via'||name==='x-real-ip')
}
