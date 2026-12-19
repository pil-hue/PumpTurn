import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeDemo,account,loss,used,impact,active,parseDay,DAY,WEEK,waiting,upcoming,monday,free,sum} from '../src/model.js'
import {update} from '../src/actions.js'
import {plan,apportion} from '../src/plan.js'
const base=parseDay('2026-12-14')
const demo=()=>makeDemo(base)
const act=(s,type,args={},actor='Admin')=>update(s,{...args,type,actor,as:actor==='Admin'?'F001':actor})
function empty(){
 const s=demo()
 s.turns=[];s.requests=[];s.outages=[];s.messages=[]
 return s
}
const report=(s,start,end)=>act(s,'outage',{start,end,reason:'Power failure',witness:'F003'},'F001')
const verify=(s,reject=false)=>act(s,'verify',{id:s.outages[0].id,note:'Witness confirmed',reject})
const request=(s,day=base+DAY,minutes=180,id='F001')=>act(s,'request',{day,field:s.farmers.find(a=>a.id===id).fields[0].name,minutes},id)
const advance=(s,now)=>act(s,'advance',{now})
const owed=(s,f='F001')=>account(s,f).owed
test('seeded water account matches the 12-hour example',()=>{
 assert.deepEqual(account(demo(),'F001'),{allotted:720,used:630,lost:90,received:0,owed:90,reserved:0,available:90,score:88})
})
test('farmer request → admin publication → verified 90-minute outage → priority → completed compensation',()=>{
 let s=request(empty())
 assert.equal(s.turns.length,0)
 assert.equal(waiting(s).length,1)
 s=act(s,'plan',{week:base})
 assert.equal(waiting(s).length,0)
 const turn=s.turns[0]
 assert.equal(turn.start,base+DAY+360);assert.equal(turn.end,base+DAY+540)
 assert.ok(s.messages.some(m=>m.type==='Turn reminder'))
 s=advance(s,turn.end)
 s=report(s,turn.start+60,turn.end-30)
 assert.equal(owed(s),0)
 assert.throws(()=>act(s,'verify',{id:s.outages[0].id,note:'test'},'F001'))
 s=verify(s);assert.equal(owed(s),90);assert.equal(used(s,turn),90)
 assert.equal(plan(s,base).length,0)
 s=act(s,'plan',{week:base+WEEK})
 assert.equal(s.turns[1].credit,true);assert.equal(owed(s),90)
 assert.equal(plan(s,base+2*WEEK).length,0)
 s=advance(s,s.turns[1].end)
 assert.equal(owed(s),0);assert.equal(account(s,'F001').received,90)
})
test('rejected reports leave allocations unchanged and cannot be approved twice',()=>{
 const s=verify(report(demo(),base+460,base+600),true)
 assert.equal(owed(s,'F002'),0);assert.throws(()=>verify(s))
})
test('cross-turn loss is split at the actual boundary; duplicate and partial overlaps are only charged once',()=>{
 let s=verify(report(demo(),base+500,base+610))
 assert.deepEqual(impact(s,s.outages[0]).map(x=>x.lost),[40,70])
 assert.equal(owed(s,'F002'),40);assert.equal(owed(s,'F003'),70)
 s=verify(report(s,base+500,base+610))
 assert.equal(impact(s,s.outages[0]).length,0)
 s=verify(report(s,base+450,base+560))
 assert.deepEqual(impact(s,s.outages[0]).map(x=>x.lost),[50])
 assert.equal(owed(s,'F002'),90);assert.equal(owed(s,'F003'),70)
})
test('outage crossing Sunday and Monday carries only earlier minutes into Monday cycle',()=>{
 const s=verify(report(demo(),base-DAY+500,base+395))
 assert.equal(owed(s,'F002'),35)
 assert.equal(account(s,'F002',base).available,0)
 assert.equal(account(s,'F002',base+WEEK).available,35)
})
test('largest balance first under 5-hour cap; excess 90 minutes carries over',()=>{
 let s=empty()
 for(const [i,n] of [90,120,180].entries()){
  const start=base-(i+1)*DAY+360
  s.turns.push({id:'t'+i,f:'F00'+(i+1),start,end:start+n})
  s=verify(report(s,start,start+n))
 }
 const scheduled=plan(s,base)
 assert.deepEqual(scheduled.map(x=>[x.f,x.end-x.start]),[['F003',180],['F002',120]])
 s=act(s,'plan',{week:base});assert.equal(plan(s,base).length,0)
 assert.deepEqual(plan(s,base+WEEK).map(x=>[x.f,x.end-x.start]),[['F001',90]])
})
test('power cut during make-up time leaves unpaid minutes outstanding without double debt',()=>{
 let s=act(demo(),'plan',{week:base+WEEK}),c=s.turns.find(x=>x.credit)
 s=advance(s,c.end);s=verify(report(s,c.start,c.start+20))
 assert.equal(owed(s),20);assert.equal(account(s,'F001').received,70)
})
test('partial proportional allocations, capped requests, and one-minute rounding',()=>{
 assert.deepEqual(apportion([{need:600,weight:1},{need:600,weight:3}],480),[120,360])
 assert.deepEqual(apportion([{need:1,weight:4},{need:600,weight:1}],120),[1,119])
 assert.deepEqual(apportion([{need:10,weight:1},{need:10,weight:1}],3),[2,1])
 let s=empty()
 s=request(request(s,base+6*DAY,720),base+6*DAY,720,'F004')
 assert.deepEqual(plan(s,base).map(x=>x.end-x.start),[240,480])
 s.pump.policy='Equal';assert.deepEqual(plan(s,base).map(x=>x.end-x.start),[360,360])
})
test('scheduler preserves occupied slots; no overlap, no booking beyond pump hours or before requested day',()=>{
 for(let k=0;k<7;k++){
  let s=makeDemo(base+k*DAY)
  for(let i=0;i<20;i++)s=request(s,base+(7+i%6)*DAY,(i%5+1)*175,'F00'+(i%7+1))
  const original=active(s)
  s=act(s,'plan',{week:base+WEEK})
  const turns=active(s)
  for(const a of original)assert.deepEqual(turns.find(x=>x.id===a.id),a)
  turns.forEach((t,i)=>{
   assert.ok(t.end>t.start&&t.start%DAY>=s.pump.open&&t.end%DAY<=s.pump.close)
   if(i)assert.ok(turns[i-1].end<=t.start)
   if(t.request)assert.ok(t.start>=s.requests.find(q=>q.id===t.request).day)
  })
 }
})
test('voluntary release and absence never add compensation, next eligible farmer gets time',()=>{
 let s=request(demo(),base+DAY,120,'F002')
 const id=upcoming(s,'F001')[0].id
 s=act(s,'release',{id,reason:'Rain'},'F001')
 assert.equal(owed(s),90);assert.equal(s.turns.at(-1).f,'F002')
 s=act(s,'release',{id:upcoming(s,'F003')[0].id,reason:'Not here',absent:true})
 assert.equal(owed(s,'F003'),0)
})
test('manual approval and rain rescheduling require reasons; conflicting times fail',()=>{
 let s=request(empty()),id=s.requests[0].id
 const approval={id,day:base+DAY,start:360}
 assert.throws(()=>act(s,'approve',approval))
 s=act(s,'approve',{...approval,reason:'Agreed'})
 const move={id:s.turns[0].id,day:base+DAY,start:540,reason:'Rain'}
 s=act(s,'move',move,'F001')
 assert.equal(s.turns[0].start,base+DAY+360)
 s=act(s,'move',move)
 assert.equal(s.turns[0].start,base+DAY+540)
 assert.ok(s.audit[0].detail.includes('Rain'))
 s=request(s,base+DAY,180,'F002')
 assert.throws(()=>act(s,'approve',{...approval,id:s.requests[1].id,start:525,reason:'Overlaps'}))
})
test('malformed or future outages and missing witnesses fail',()=>{
 const s=demo()
 assert.throws(()=>report(s,s.now-10,s.now+20));assert.throws(()=>report(s,s.now,s.now-10))
 assert.throws(()=>act(s,'outage',{start:base,end:s.now,reason:'Power failure',witness:' '}))
})
test('registration assigns IDs, stores multiple fields, deactivation preserves history',()=>{
 const a={name:'Test',phone:'9090000123',active:true,channel:'SMS',lang:'te',fields:[{name:'A',area:2,active:true},{name:'B',area:3,active:true}]}
 let s=act(demo(),'farmer',a)
 assert.equal(s.farmers.at(-1).id,'F008')
 assert.throws(()=>act(s,'farmer',a))
 s=act(s,'farmer',{...a,id:'F008',active:false,reason:'Moved'})
 assert.equal(s.farmers.at(-1).active,false)
 assert.throws(()=>request(s,base+DAY,120,'F008'))
})
