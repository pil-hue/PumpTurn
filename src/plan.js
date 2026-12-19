import {DAY,WEEK,account,active,free,waiting,fieldOf,member,sum,sorted} from './model.js'

// Capped weighted water filling. Redistribute the spare minutes of small requests.
// Round by largest fractional remainder, with original queue order breaking ties.
export function apportion(jobs,minutes){
 const result=jobs.map(()=>0)
 let pool=jobs.map((x,i)=>({...x,i}))
 while(pool.length&&minutes>0){
  const weights=sum(pool,j=>j.weight)
  const satisfied=pool.filter(x=>x.need<=minutes*x.weight/weights)
  if(satisfied.length){
   for(const x of satisfied){result[x.i]=x.need;minutes-=x.need}
   pool=pool.filter(x=>!satisfied.includes(x))
  }else{
   for(const x of pool){const raw=minutes*x.weight/weights;result[x.i]=Math.floor(raw);x.fraction=raw-result[x.i]}
   const remainder=minutes-sum(pool,x=>result[x.i])
   pool.sort((a,b)=>b.fraction-a.fraction||a.i-b.i).slice(0,remainder).forEach(x=>result[x.i]++)
   break
  }
 }
 return result
}
export function plan(s,week){
 const slots=[],end=week+WEEK
 const gaps=Array.from({length:7},(_,i)=>free(s,week+i*DAY)).flat()
 function assign(job,n,credit=false){
  let left=n
  for(const g of gaps){
   const start=Math.max(g[0],job.day??week)
   if(g[1]<=start||!left)continue
   const take=Math.min(left,g[1]-start)
   slots.push({start,end:start+take,credit,f:job.f,field:job.field,request:job.id})
   g[0]=start+take;left-=take
  }
  return n-left
 }
 let cap=s.pump.cap-sum(active(s).filter(t=>t.credit&&t.start>=week&&t.start<end),t=>t.end-t.start)
 const debts=s.farmers.filter(x=>x.active).map(x=>({f:x.id,field:x.fields.find(b=>b.active).name,amount:account(s,x.id,week).available})).sort((a,b)=>b.amount-a.amount||a.f.localeCompare(b.f))
 for(const d of debts){if(cap>0&&d.amount)cap-=assign(d,Math.min(cap,d.amount),true)}
 // Allocate regular time a day at a time. One weight per farmer, unique fields only.
 const pending=waiting(s).filter(r=>r.day<end&&member(s,r.f)?.active&&fieldOf(s,r.f,r.field)?.active).map(a=>({...a}))
 for(let day=week;day<end;day+=DAY){
  const jobs=new Map()
  for(const q of pending.filter(a=>a.day<=day&&a.remaining)){
   if(!jobs.has(q.f))jobs.set(q.f,{f:q.f,fields:new Set(),weight:0,need:0,requests:[]})
   const job=jobs.get(q.f)
   job.need+=q.remaining;job.requests.push(q)
   if(!job.fields.has(q.field)){
    job.fields.add(q.field)
    job.weight=s.pump.policy==='Equal'?1:job.weight+fieldOf(s,q.f,q.field).area
   }
  }
  const list=[...jobs.values()]
  const available=sum(gaps.filter(([a,b])=>a>=day&&a<day+DAY),([a,b])=>b-a)
  const allocation=apportion(list,available)
  list.forEach((j,i)=>{
   let n=allocation[i]
   for(const r of j.requests){
    const take=assign({...r,day},Math.min(n,r.remaining))
    r.remaining-=take;n-=take
   }
  })
 }
 return sorted(slots)
}
