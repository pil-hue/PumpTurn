import {DAY,WEEK,midnight,monday,dateISO,active,member,waiting,account,free,fieldOf,notify,reminders,impact,loss,languages,channels} from './model.js'
import {plan} from './plan.js'
function check(test,msg='Check the details and try again.'){if(!test)throw Error(msg)}
function clean(x,n=160){check(typeof x==='string'&&x.trim()&&x.length<=n);return x.trim()}
function dateOk(x){return Number.isSafeInteger(x)&&x>0&&x<1e10&&x%DAY===0}
function inDay(x){return Number.isInteger(x)&&x>=0&&x<DAY}
export function update(prev,a){
 const s=structuredClone(prev)
 const {actor,as:f,type,id}=a,admin=actor==='Admin',user=member(s,f),p=s.pump
 check(user?.active&&(admin||actor===f))
 const src=channels.includes(a.source)?a.source:'App'
 const turn=active(s).find(x=>x.id===id),req=waiting(s).find(x=>x.id===id)
 const audit=(type,detail)=>s.audit.unshift({at:s.now,who:actor,type,detail})
 const available=(start,end,ignore)=>free(s,midnight(start),ignore).some(([x,y])=>start>=x&&end<=y)
 function book(slot){
  check(available(slot.start,slot.end),'Time unavailable. Check pump hours and existing turns.')
  const t={...slot,id:'T'+s.serial++}
  s.turns.push(t)
  if(t.request){
   const q=waiting(s).find(r=>r.id===t.request)
   check(q&&q.remaining>=t.end-t.start)
   q.remaining-=t.end-t.start
  }
  notify(s,t.f,t.credit?'Make-up turn':'Turn approved','',t)
  return t
 }
 function offer(t){
  const start=Math.max(s.now,t.start)
  const q=waiting(s).find(r=>r.f!==t.f&&r.day<=midnight(t.start)&&member(s,r.f).active&&fieldOf(s,r.f,r.field).active)
  if(q&&start<t.end){const assigned=book({f:q.f,field:q.field,start,end:Math.min(t.end,start+q.remaining),request:q.id});audit('Turn approved',assigned.id+' · '+q.f)}
 }
 switch(type){
 case 'request':{
  check(fieldOf(s,f,a.field)?.active&&dateOk(a.day)&&a.day>=midnight(s.now)&&a.day<=s.now+365*DAY)
  check(Number.isInteger(a.minutes)&&a.minutes>0&&a.minutes<=DAY)
  const q={id:'R'+s.serial++,f,field:a.field,day:a.day,minutes:a.minutes,remaining:a.minutes,at:s.now,source:src}
  s.requests.push(q);audit('Request queued',q.id+' · '+q.f+' · '+src);notify(s,f,'Request queued','#'+waiting(s).length);break
 }
 case 'approve':{
  check(admin&&req)
  const reason=clean(a.reason)
  if(a.reject){req.closed='Rejected';notify(s,req.f,'Rejected',reason);audit('Rejected',id+' · '+reason);break}
  check(dateOk(a.day)&&inDay(a.start)&&a.day>=req.day&&member(s,req.f).active&&fieldOf(s,req.f,req.field)?.active)
  const start=a.day+a.start
  const t=book({f:req.f,field:req.field,start,end:start+req.remaining,request:id})
  audit('Turn approved',id+' · '+t.id+' · '+reason);break
 }
 case 'plan':{
  check(admin&&dateOk(a.week)&&monday(a.week)===a.week&&a.week>=monday(s.now))
  const list=plan(s,a.week)
  check(list.length,'No eligible requests or available hours')
  const ids=list.map(x=>book(x).id)
  audit('Schedule published',dateISO(a.week)+' · '+p.policy+' · '+ids.join(', '));break
 }
 case 'outage':{
  check(Number.isSafeInteger(a.start)&&Number.isSafeInteger(a.end)&&a.start>0&&a.end>a.start&&a.end<=s.now,'Use past times in the correct order.')
  check(['Power failure','Pump breakdown','Water interruption'].includes(a.reason))
  const report={id:'O'+s.serial++,f,start:a.start,end:a.end,at:s.now,witness:clean(a.witness,80),source:src,reason:a.reason,status:'Pending'}
  s.outages.unshift(report);audit('Outage reported',report.id+' · '+src);notify(s,f,'Sent for verification',report.id);break
 }
 case 'verify':{
  const o=s.outages.find(x=>x.id===id)
  check(admin&&o?.status==='Pending')
  o.decided=s.now;o.status=a.reject?'Rejected':'Verified';o.order=s.serial++;o.note=clean(a.note)
  const rows=a.reject?[]:impact(s,o)
  audit(o.status,id+' · '+o.note+' · '+rows.map(x=>x.f+' +'+x.lost+' min').join(', '))
  for(const fid of new Set([o.f,...rows.map(x=>x.f)]))notify(s,fid,o.status,o.id)
  break
 }
 case 'ack':{
  check(turn?.f===f&&turn.start>=s.now)
  turn.ack=true;audit('Attendance confirmed',id+' · '+src);notify(s,f,'Attendance confirmed','',turn);break
 }
 case 'release':{
  check(turn&&(turn.f===f||admin)&&turn.end>s.now)
  if(a.absent)check(admin&&turn.start<=s.now&&!loss(s,turn),'A verified loss cannot be removed.')
  else check(turn.start>=s.now)
  const reason=clean(a.reason)
  turn.removed=a.absent?'Absent':'Released'
  for(const c of s.changes)if(c.turn===id&&c.status==='Pending')c.status='Rejected'
  audit(turn.removed,id+' · '+reason);notify(s,turn.f,turn.removed,reason,turn);offer(turn);break
 }
 case 'move':{
  check(turn&&(admin||turn.f===f)&&turn.start>=s.now)
  const reason=clean(a.reason),start=a.day+a.start,end=start+turn.end-turn.start
  const old=s.changes.find(c=>c.turn===id&&c.status==='Pending')
  if(!admin){
   check(!old,'Already waiting for approval.')
   check(dateOk(a.day)&&inDay(a.start)&&start>=s.now)
   s.changes.unshift({id:'C'+s.serial++,turn:id,day:a.day,start:a.start,f,reason,status:'Pending'})
   audit('Reschedule',id+' · '+reason);notify(s,f,'Request queued',id);break
  }
  if(a.reject){check(old);old.status='Rejected';audit('Rejected',id+' · '+reason);notify(s,turn.f,'Rejected',reason);break}
  check(dateOk(a.day)&&inDay(a.start)&&start!==turn.start&&available(start,end,id),'Time unavailable. Check pump hours and existing turns.')
  if(turn.credit)check(monday(start)===monday(turn.start),'Keep make-up turns in the same week.')
  const before={...turn}
  Object.assign(turn,{start,end,reminded:false,ack:false})
  if(old)old.status='Confirmed'
  audit('Rescheduled',id+' · '+before.start+' → '+start+' · '+reason)
  notify(s,turn.f,'Rescheduled',reason,turn)
  if(start>=before.end||end<=before.start)offer(before)
  break
 }
 case 'farmer':{
  check(!id||admin||id===f)
  const old=id&&member(s,id)
  check(!id||old)
  const phone=clean(a.phone,10)
  check(/^\d{10}$/.test(phone)&&!s.farmers.some(x=>x.id!==id&&x.phone===phone),'Use a unique 10-digit phone number.')
  check(p.channels.includes(a.channel)&&p.languages.includes(a.lang)&&typeof a.active==='boolean'&&(admin||a.active))
  check(a.fields.length&&a.fields.some(b=>b.active)&&a.fields.length<=30)
  const fields=a.fields.map(x=>{check(Number.isFinite(x.area)&&x.area>0&&typeof x.active==='boolean');return {name:clean(x.name,40),active:x.active,area:x.area}})
  check(new Set(fields.map(b=>b.name)).size===fields.length)
  if(old){
   check(old.fields.every(b=>fields.some(x=>x.name===b.name)))
   const needed=active(s).filter(t=>t.end>s.now).concat(waiting(s)).filter(x=>x.f===id)
   check(needed.every(q=>a.active&&fields.some(b=>b.active&&b.name===q.field))&&(a.active||s.farmers.some(x=>x.id!==id&&x.active)),'Resolve upcoming turns and requests first.')
  }
  const record={id:id||'F'+String(s.farmers.length+1).padStart(3,'0'),name:clean(a.name,60),phone,lang:a.lang,channel:a.channel,active:a.active,fields}
  if(id)Object.assign(old,record);else s.farmers.push(record)
  audit(id?'Edit farmer':'Register farmer',record.id+' · '+(admin&&id?clean(a.reason):actor));break
 }
 case 'settings':{
  check(admin)
  const v=a.pump
  check(inDay(v.open)&&inDay(v.close)&&v.open<v.close&&inDay(v.peak)&&Number.isInteger(v.cap)&&v.cap>=0&&v.cap<=WEEK&&['Area','Equal'].includes(v.policy))
  check(v.languages.length&&v.languages.every(k=>languages.includes(k))&&v.channels.length&&v.channels.every(k=>channels.includes(k))&&(!v.rain||dateOk(v.rain)))
  check(s.farmers.filter(a=>a.active).every(a=>v.channels.includes(a.channel)&&v.languages.includes(a.lang)),'Update farmer preferences first.')
  check(active(s).filter(a=>a.end>s.now).every(a=>a.start%DAY>=v.open&&a.end%DAY<=v.close),'Operating hours must cover future turns.')
  s.pump={village:clean(v.village,60),name:clean(v.name,60),open:v.open,close:v.close,peak:v.peak,cap:v.cap,policy:v.policy,rain:v.rain,channels:v.channels,languages:v.languages,power:p.power}
  if(v.rain&&v.rain!==p.rain)for(const t of active(s).filter(a=>midnight(a.start)===v.rain&&a.start>=s.now))notify(s,t.f,'Rain expected. Your turn stays confirmed.','',t)
  audit('Pump settings',clean(a.reason)+' · '+JSON.stringify(s.pump));break
 }
 case 'power':check(admin);p.power=!p.power;audit(p.power?'Power on':'Power off',clean(a.reason));break
 case 'advance':{
  check(Number.isSafeInteger(a.now)&&a.now>s.now&&a.now<=s.now+365*DAY,'Choose a later time within one year.')
  const from=s.now
  for(const t of active(s))if(!t.reminded&&t.start>=from&&t.start-DAY<=a.now){s.now=Math.max(t.start-DAY,from);notify(s,t.f,'Turn reminder','',t);t.reminded=true}
  s.now=a.now;audit('Time updated',dateISO(from)+' → '+dateISO(a.now));break
 }
 case 'help':audit('Callback requested',f+' · '+src);notify(s,f,'Callback requested',src);break
 default:throw Error('Unknown action')
 }
 reminders(s);s.rev++
 return s
}
