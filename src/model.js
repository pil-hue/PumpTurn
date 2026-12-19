// All time is measured in whole local minutes, using an IST village clock.
export const DAY=1440, WEEK=DAY*7
export const dateISO=m=>new Date(m*60000).toISOString().slice(0,10)
export const midnight=m=>Math.floor(m/DAY)*DAY
export const parseDay=d=>Date.parse(d+'T00:00Z')/60000
export const monday=m=>midnight(m)-((new Date(m*60000).getUTCDay()+6)%7)*DAY
export const hhmm=m=>new Date(m*60000).toISOString().slice(11,16)
export function timeVal(h){const [a,b]=String(h).split(':').map(Number);return a*60+b}
export const sorted=arr=>[...arr].sort((a,b)=>a.start-b.start)
export const sum=(arr,fn)=>arr.reduce((n,a)=>n+fn(a),0)
export const active=s=>sorted(s.turns.filter(t=>!t.removed))
export const upcoming=(s,id)=>active(s).filter(t=>t.f===id&&t.end>s.now)
export const channels=['App','SMS','Voice call']
export const languages=['en','te','hi']
export function makeDemo(base=midnight(Date.now()/60000+330)){
 const farmers=['Ramesh Reddy','Lakshmi Devi','Venkat Rao','Suresh Kumar','Anitha Rani','Ravi Naidu','Kavitha Rao'].map((name,i)=>({
   id:'F00'+(i+1),name,phone:'900000000'+i,lang:languages[i%3],channel:channels[(i+1)%3],active:true,
   fields:[{name:['East field','Mango grove','North field','Rice paddy','West field','Hill farm','South field'][i],area:[2,3,2,4,1.5,1,2][i],active:true}]
 }))
 const s={rev:1,serial:100,now:base+630,pump:{village:'Ramapuram',name:'Pump 01',open:360,close:1080,cap:300,policy:'Area',power:true,rain:0,peak:1020,channels,languages},farmers,turns:[],requests:[],outages:[],messages:[],audit:[],changes:[]}
 const slot=(d,i,h,n=3)=>{const start=base+d*DAY+h*60;s.turns.push({id:'T'+s.serial++,f:farmers[i].id,field:farmers[i].fields[0].name,start,end:start+n*60})}
 for(let d=-6;d<=6;d++){
   const rows=d===0?[1,2,3,4]:d===1?[0,4,5,6]:d===-1?[0,2,4,5]:d===-3?[0,1,3,6]:d===-5?[0,6,5,4]:d===-6?[0,2,5,6]:d===4?[3,0,1,5]:[1,2,3,4].map(i=>1+((i+Math.abs(d))%6))
   rows.forEach((i,j)=>slot(d,i,6+3*j))
 }
 s.outages.push({id:'O101',f:'F001',start:base-DAY+420,end:base-DAY+510,reason:'Power failure',witness:'F003',status:'Verified',at:base-DAY+532,source:'App',note:'F003',decided:base-DAY+540})
 s.requests.push({id:'R102',f:'F004',field:'Rice paddy',day:base+7*DAY,minutes:180,remaining:180,at:base+450,source:'App'})
 s.audit.push({at:base-DAY+540,who:'Admin',type:'Verified',detail:'O101 · F003'},{at:base-DAY+532,who:'F001',type:'Outage reported',detail:'O101'})
 notify(s,'F001','Verified','O101')
 reminders(s)
 return s
}
export function notify(s,f,type,detail='',turn){
 const farmer=s.farmers.find(a=>a.id===f)
 if(farmer)s.messages.unshift({id:'M'+s.serial++,at:s.now,f,type,detail,turn:turn&&{...turn},channel:farmer.channel,lang:farmer.lang})
}
export function reminders(s){
 for(const t of active(s)){
  if(t.start>=s.now&&t.start<=s.now+DAY&&!t.reminded){notify(s,t.f,'Turn reminder','',t);t.reminded=true}
 }
}
// Union overlapping incident intervals before charging losses. Only elapsed time counts.
export function loss(s,t,extra=null){
 const windows=sorted(s.outages.filter(o=>o.status==='Verified').concat(extra?[extra]:[]))
 let cursor=t.start,minutes=0
 for(const o of windows){
  const end=Math.min(t.end,s.now,o.end)
  minutes+=Math.max(0,end-Math.max(cursor,o.start))
  cursor=Math.max(cursor,end)
 }
 return minutes
}
export function impact(s,o){
 const before={...s,outages:s.outages.filter(x=>x.id!==o.id&&(!o.decided||!x.decided||x.order<o.order||(!x.order&&x.decided<=o.decided)))}
 return active(s).map(t=>({...t,lost:loss(before,t,o)-loss(before,t)})).filter(t=>t.lost>0)
}
export const used=(s,t)=>Math.max(0,Math.min(t.end,s.now)-t.start-loss(s,t))
export function account(s,f,until=Infinity){
 const turns=active(s).filter(t=>t.f===f&&t.start<s.now)
 const regular=turns.filter(t=>!t.credit),comp=turns.filter(t=>t.credit)
 const allotted=sum(regular,t=>Math.min(t.end,s.now)-t.start),lost=sum(regular,t=>loss(s,t)),received=sum(comp,t=>used(s,t))
 const reserved=sum(active(s).filter(t=>t.credit&&t.f===f),t=>Math.max(0,t.end-Math.max(s.now,t.start)))
 const owed=Math.max(0,lost-received)
 const eligible=sum(regular,t=>loss(s,{...t,end:Math.min(t.end,until)}))
 return {allotted,used:allotted-lost,lost,received,owed,reserved,available:Math.max(0,eligible-received-reserved),score:allotted?Math.round(100*(allotted-owed)/allotted):null}
}
export const free=(s,day,ignore)=>{
 const blocks=active(s).filter(t=>t.id!==ignore&&t.start>=day&&t.start<day+DAY)
 const result=[]
 let cursor=Math.max(s.now,day+s.pump.open)
 for(const t of blocks){if(t.start>cursor)result.push([cursor,t.start]);cursor=Math.max(cursor,t.end)}
 if(cursor<day+s.pump.close)result.push([cursor,day+s.pump.close])
 return result
}
export function waiting(s){return s.requests.filter(r=>r.remaining>0&&!r.closed)}
export const member=(s,f)=>s.farmers.find(a=>a.id===f)
export const fieldOf=(s,f,name)=>member(s,f)?.fields.find(a=>a.name===name)

