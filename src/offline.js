import {makeDemo} from './model.js'
import {update} from './actions.js'

// The offline file keeps a separate sample database and never contacts the hosted API.
const key='pumpturn-offline-v1'
let storage
try{
 storage=window.localStorage
 storage.setItem(key+'-probe','1')
 storage.removeItem(key+'-probe')
}catch{storage=null}

function read(key){
 try{return JSON.parse(storage?.getItem(key)||'null')}catch{return null}
}
export const prefs=new Proxy(read(key+'-prefs')||{},{
 set(obj,k,v){obj[k]=v;try{storage?.setItem(key+'-prefs',JSON.stringify(obj))}catch{}return true}
})
let villages=read(key)||{demo:makeDemo()}
const boardGroup=new URLSearchParams(location.hash.slice(1)).get('board')
let group=boardGroup||prefs.group||'demo'
if(!Object.hasOwn(villages,group))group='demo'
function save(data){
 try{storage?.setItem(key,JSON.stringify(data))}catch{storage=null}
 villages=data
}
save(villages)
export async function load(){
 villages=read(key)||villages
 const groups=Object.entries(villages).map(([id,s])=>({id,village:s.pump.village,pump:s.pump.name}))
 return {...villages[group],groups}
}
export function switchGroup(id){
 if(!storage){alert('Enable local file storage in your browser to switch villages.');return}
 prefs.group=id;prefs.fid='F001';location.reload()
}
export function openBoard(){
 if(!storage){window.print();return}
 window.open(location.href.split('#')[0]+'#board='+encodeURIComponent(group),'_blank','noopener')
}
export async function post(current,a){
 if(boardGroup)throw Error('Read only')
 const src=(read(key)||villages)
 if(current.rev!==src[group].rev)throw Error('Schedule changed. Try again.')
 if(a.type==='createGroup'){
  if(!storage)throw Error('Enable local file storage to create a village.')
  const id='village-'+Date.now(),fresh=makeDemo()
  for(const k of ['turns','outages','audit','requests','messages','changes'])fresh[k]=[]
  fresh.farmers=[{...current.farmers.find(x=>x.id===a.as),id:'F001'}]
  const next=update(fresh,{type:'settings',as:'F001',actor:'Admin',pump:{...fresh.pump,village:a.village,name:a.name,open:a.open,close:a.close,policy:a.policy,cap:a.cap},reason:'New village group'})
  save({...src,[id]:next});switchGroup(id)
 }else save({...src,[group]:update(src[group],a)})
 return load()
}
export const boardOnly=!!boardGroup
export const login=async()=>({ok:true}),register=async()=>({ok:true}),logout=async()=>{}
