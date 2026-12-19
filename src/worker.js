import {api} from './api.js'
import files from 'pumpturn:assets'
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  if(path.startsWith('/api/'))return api(req,env.DB)
  const item=files[path==='/board'?'/':path==='/downloads/'?'/downloads':path]
  if(!Array.isArray(item))return new Response('Not found',{status:404})
  const [type,encoded]=item
  const attachment=path.startsWith('/downloads/PumpTurn.')
  const headers={'Content-Type':type,'Cache-Control':attachment||type.startsWith('text/html')?'private, no-store':'public,max-age=60,must-revalidate'}
  if(attachment)headers['Content-Disposition']='attachment; filename="'+path.split('/').at(-1)+'"'
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),x=>x.charCodeAt(0))
  return new Response(bytes,{headers})
 }
}
