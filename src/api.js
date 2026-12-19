import {update} from './actions.js'
import {makeDemo,active,loss,account,midnight} from './model.js'
import {authenticate,handleAuth} from './auth.js'
const reply=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})
const fail=(error,status=400)=>reply({error},status)
const conflict=()=>fail('Schedule changed. Try again.',409)
async function read(db,owner,group){
 const row=await db.prepare('SELECT state_json FROM village_history WHERE owner_id=? AND group_id=? ORDER BY revision DESC LIMIT 1').bind(owner,group).first()
 return row?JSON.parse(row.state_json):null
}
async function save(db,owner,group,s){
 const result=await db.prepare('INSERT INTO village_history (owner_id,group_id,revision,village,pump,state_json) VALUES (?,?,?,?,?,?) ON CONFLICT(owner_id,group_id,revision) DO NOTHING').bind(owner,group,s.rev,s.pump.village,s.pump.name,JSON.stringify(s)).run()
 return result.meta.changes===1
}
function board(s){
 return {rev:s.rev,now:s.now,pump:s.pump,turns:active(s).map(({f,start,end,credit})=>({f,start,end,credit:!!credit})),outages:s.outages.filter(o=>o.status==='Verified').map(({id,reason,start,end,status})=>({id,reason,start,end,status})),farmers:s.farmers.map(({id})=>({id})),audit:s.audit.map(({at,type,who})=>({at,type,who}))}
}
export async function api(req,db,env={}){
 const url=new URL(req.url)
 if(url.pathname==='/api/health'){
  if(req.method!=='GET')return fail('Method not allowed',405)
  try{
   await db.prepare('SELECT 1 AS ok').bind().first()
   return reply({ok:true,db:true})
  }catch{return fail('Database unavailable',503)}
 }
 if(url.pathname.startsWith('/api/auth/'))return handleAuth(req,db,env)
 const auth=await authenticate(req,env)
 if(auth.misconfigured)return fail('Server authentication is not configured.',500)
 const user=auth.user
 if(!user)return fail('Sign in to PumpTurn.',401)
 const group=url.searchParams.get('group')||'demo'
 if(!/^[a-z0-9-]{1,48}$/.test(group))return fail('Invalid village')
 if(!['GET','POST'].includes(req.method))return fail('Method not allowed',405)
 let s=await read(db,user,group)
 if(!s&&group==='demo'){
  const seed=makeDemo()
  if(await save(db,user,group,seed))s=seed
  else s=await read(db,user,group)
 }
 if(!s)return fail('Village not found',404)
 if(url.pathname==='/api/board')return req.method==='GET'?reply(board(s)):fail('Read only',405)
 if(url.pathname!=='/api/data')return fail('Not found',404)
 if(req.method==='GET'){
  const list=await db.prepare('SELECT group_id AS id,village,pump,MAX(revision) AS rev FROM village_history WHERE owner_id=? GROUP BY group_id ORDER BY group_id').bind(user).all()
  return reply({...s,groups:list.results,authMode:auth.mode})
 }
 if(!req.headers.get('content-type')?.startsWith('application/json'))return fail('Expected JSON',415)
 let payload
 try{const raw=await req.text();if(raw.length>20000)return fail('Request too large',413);payload=JSON.parse(raw)}catch{return fail('Invalid request')}
 if(!payload?.action||payload.rev!==s.rev)return conflict()
 const a=payload.action
 let result,target=group
 try{
  if(a.type==='createGroup'&&a.actor==='Admin'){
   target=crypto.randomUUID()
   const fresh=makeDemo()
   for(const key of ['turns','outages','farmers','audit','requests','messages','changes'])fresh[key]=[]
   const founder={...s.farmers.find(x=>x.id===a.as&&x.active),id:'F001'}
   if(!founder.name)return fail('Choose an active farmer')
   fresh.farmers=[founder]
   result=update(fresh,{type:'settings',as:founder.id,actor:'Admin',pump:{...fresh.pump,village:a.village,name:a.name,open:a.open,close:a.close,policy:a.policy,cap:a.cap},reason:'New village group'})
   result.rev=1
  }else result=update(s,a)
 }catch(e){return fail(e instanceof TypeError?'Check the details and try again.':e.message)}
 if(!await save(db,user,target,result))return conflict()
 return reply({...result,group:target})
}
