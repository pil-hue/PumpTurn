const board=location.pathname==='/board'
let group=board?new URLSearchParams(location.search).get('group')||'demo':localStorage.group||'demo'
async function request(options){
 const res=await fetch((board?'/api/board':'/api/data')+'?group='+encodeURIComponent(group),options)
 const data=await res.json()
 if(!res.ok)throw new Error(data.error)
 return data
}
export const load=()=>request()
export function switchGroup(id){
 localStorage.group=id;localStorage.fid='F001';location.replace('/')
}
export async function post(current,action){
 const data=await request({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev:current.rev,action})})
 if(action.type==='createGroup'){switchGroup(data.group);return data}
 return {...data,groups:current.groups.map(g=>g.id===group?{...g,village:data.pump.village,pump:data.pump.name}:g)}
}
export const boardOnly=board,prefs=localStorage
export function openBoard(){window.open('/board?group='+encodeURIComponent(group),'_blank','noopener')}
