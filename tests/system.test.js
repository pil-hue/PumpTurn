import {test} from 'node:test'
import assert from 'node:assert/strict'
import {JSDOM,VirtualConsole} from 'jsdom'
import {localDB} from '../local-db.mjs'
import worker from '../dist/server/index.js'
const origin='https://example.test'
function rig(){
 const DB=localDB()
 function run(path,opts={},id='demo-owner'){
  const req=new Request(new URL(path,origin),{...opts,headers:{...opts.headers,...(id?{'oai-authenticated-user-id':id}:{})}})
  return worker.fetch(req,{DB})
 }
 const send=(rev,action,path='/api/data')=>run(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev,action})})
 return {DB,run,send}
}
const load=async run=>(await run('/api/data')).json()
const identity={actor:'Admin',as:'F001'}
test('API authenticates, persists and isolates owners and rejects stale writes',async()=>{
 const {run,DB,send}=rig()
 assert.equal((await run('/api/data',{},'')).status,401)
 const s=await load(run)
 const action={...identity,type:'power',reason:'Checking pump'}
 assert.equal((await send(s.rev,action)).status,200)
 assert.equal((await send(s.rev,action)).status,409)
 assert.equal((await load(run)).pump.power,false)
 const alt=await (await run('/api/data',{},'second')).json()
 assert.equal(alt.pump.power,true)
 assert.equal(DB.prepare('SELECT count(*) n FROM village_history').bind().first().n,3)
 DB.close()
})
test('API uses a separate, read-only board projection and keeps villages independent',async()=>{
 const {run,DB,send}=rig()
 const s=await load(run)
 const r=await send(s.rev,{...identity,type:'createGroup',village:'Test',name:'Pump 02',open:360,close:1200,cap:180,policy:'Area'})
 const d=await r.json()
 assert.equal(d.turns.length,0);assert.equal(d.farmers.length,1)
 assert.equal((await load(run)).groups.length,2)
 const b=await (await run('/api/board')).json()
 for(const term of ['Ramesh','9000000000','witness','note','detail','field','phone','reason for change'])assert.ok(!JSON.stringify(b).includes(term))
 assert.equal((await send(s.rev,{},'/api/board')).status,405)
 DB.close()
})
async function ui(path='/'){
 const {run,DB}=rig()
 const errors=[]
 const logger=new VirtualConsole()
 logger.on('jsdomError',e=>errors.push(e.message))
 logger.on('error',e=>errors.push(String(e)))
 const html=await(await run(path)).text()
 const dom=new JSDOM(html,{url:origin+path,runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:logger})
 const w=dom.window,D=w.document
 w.fetch=(path,o)=>run(path,o)
 w.scrollTo=()=>{}
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.eval(await(await run('/app.js')).text())
 const delay=()=>new Promise(r=>setTimeout(r,32))
 const txt=()=>D.body.textContent
 const btn=(str,root=D)=>[...root.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')===str||x.textContent.trim()===str)
 const click=async(str,root)=>{const b=typeof str==='string'?btn(str,root):str;assert.ok(b,'Cannot find '+str+' '+txt().slice(-350)+' '+errors);b.click();await delay()}
 const field=(name,value)=>{const input=D.querySelector('[name='+name+']');assert.ok(input,name);input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}))}
 const done=()=>{w.close();DB.close();assert.deepEqual(errors,[])}
 await delay();await delay()
 return {run,D,txt,btn,click,field,done,delay}
}
test('compiled home, Telugu and Hindi, all pages and admin tabs render',async()=>{
 const {D,txt,btn,click,done}=await ui()
 assert.match(txt(),/Namaste, Ramesh/)
 assert.match(txt(),/1h 30m/)
 for(const [name,word] of [['తెలుగు','నమస్కారం'],['हिन्दी','नमस्ते'],['English','Namaste']]){
  await click(D.querySelector('.lang'));await click(name,D.querySelector('.dropdown'));assert.ok(txt().includes(word))
 }
 for(const name of ['Schedule','Water history','Village board','Home'])await click(name)
 await click('Admin')
 for(const name of ['Outages','Farmers','Balances','Notifications','Audit log','Schedule','Requests'])await click(name,D.querySelector('.tabs'))
 await click('Generate schedule')
 assert.match(txt(),/Publish schedule/)
 done()
})
test('compiled UI queues a request and admin verifies an outage, then publishes and reloads it',async()=>{
 const {run,D,txt,btn,click,field,done}=await ui()
 await click('Request water');await click('Send request')
 assert.equal((await load(run)).requests.length,2)
 await click('Report outage');field('witness','F004');await click('Submit report')
 assert.equal((await load(run)).outages[0].status,'Pending')
 await click('Admin');await click('Outages',D.querySelector('.tabs'))
 await click(D.querySelector('.card button.full'))
 field('reason','Checked with farmer');await click('Verify outage')
 assert.equal((await load(run)).outages[0].status,'Verified')
 await click('Generate schedule');await click('Publish schedule')
 assert.ok((await load(run)).turns.some(t=>t.credit))
 done()
})
test('SMS and IVR controls read and update the same ledger and queue',async()=>{
 const {D,txt,run,click,done}=await ui()
 await click('SMS & calls')
 await click('BAL');assert.match(D.querySelector('.thread').textContent,/Still owed/)
 await click('1');assert.ok((await load(run)).turns.some(t=>t.ack))
 await click('BOOK');await click('Send request');assert.equal((await load(run)).requests.at(-1).source,'SMS')
 await click('Voice call');await click('Start call');await click(D.querySelectorAll('.keypad button')[1])
 assert.match(D.querySelector('dialog').textContent,/1 hour 30 min/)
 await click(D.querySelectorAll('.keypad button')[4])
 assert.equal((await load(run)).audit[0].type,'Callback requested')
 await click('End call');done()
})
test('standalone board and print table never expose member or witness data',async()=>{
 const {D,txt,done}=await ui('/board')
 assert.match(txt(),/Village board/);assert.ok(D.querySelectorAll('.print tbody tr').length>=20)
 for(const name of ['Ramesh','Lakshmi','90000000','Rice paddy','Admin menu','Report outage'])assert.ok(!txt().includes(name))
 done()
})
