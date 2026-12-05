import { defineEventHandler,getRequestURL,setHeader } from 'h3'
import { privateApiResponse } from '../utils/api-response-policy'
export default defineEventHandler(event=>{
  const pathname=getRequestURL(event).pathname
  if(pathname!=='/api/v1'&&!pathname.startsWith('/api/v1/'))return
  setHeader(event,'X-Content-Type-Options','nosniff')
  if(privateApiResponse(pathname,event.method)){
    setHeader(event,'Cache-Control','private, no-store')
  }
})
