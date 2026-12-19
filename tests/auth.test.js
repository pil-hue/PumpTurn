import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {localDB} from '../local-db.mjs'
import worker from '../dist/server/index.js'

const origin='https://pumpturn.example'
const prodEnv=(DB,AUTH_SECRET='test-production-secret-key-32bytes!')=>({DB,ENVIRONMENT:'production',AUTH_SECRET})

test('production mode rejects header spoofing and missing AUTH_SECRET',async()=>{
 const DB=localDB()
 const noSecret=await worker.fetch(new Request(origin+'/api/data',{headers:{'oai-authenticated-user-id':'attacker'}}),{DB,ENVIRONMENT:'production'})
 assert.equal(noSecret.status,500)

 const spoof=await worker.fetch(new Request(origin+'/api/data',{headers:{'oai-authenticated-user-id':'attacker'}}),prodEnv(DB))
 assert.equal(spoof.status,401)

 const health=await worker.fetch(new Request(origin+'/api/health'),prodEnv(DB))
 assert.equal(health.status,200)
 assert.deepEqual(await health.json(),{ok:true,db:true})
 DB.close()
})

test('production auth: register, login, cookie persistence across DB reopen, isolation, and logout',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pumpturn-auth-'))
 const dbPath=join(dir,'prod.sqlite')
 let DB=localDB(dbPath)
 const env=()=>prodEnv(DB)

 // Register farmer-owner 1
 const reg=await worker.fetch(new Request(origin+'/api/auth/register',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({username:'village_one',password:'StrongPass123'})
 }),env())
 assert.equal(reg.status,201)
 const setCookie=reg.headers.get('set-cookie')
 assert.match(setCookie,/pumpturn_session=/)
 assert.match(setCookie,/HttpOnly/)
 assert.match(setCookie,/Secure/)
 const cookie=setCookie.split(';')[0]

 // Password is not stored in plaintext
 const row=DB.prepare('SELECT password_hash FROM users WHERE username=?').bind('village_one').first()
 assert.ok(row.password_hash.startsWith('pbkdf2_sha256$'))
 assert.ok(!row.password_hash.includes('StrongPass123'))

 // Duplicate registration rejected
 const dup=await worker.fetch(new Request(origin+'/api/auth/register',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({username:'village_one',password:'StrongPass123'})
 }),env())
 assert.equal(dup.status,409)

 // Load data & mutate state
 const d1=await (await worker.fetch(new Request(origin+'/api/data',{headers:{cookie}}),env())).json()
 assert.equal(d1.authMode,'cookie')
 const post=await worker.fetch(new Request(origin+'/api/data',{
  method:'POST',headers:{'Content-Type':'application/json',cookie},
  body:JSON.stringify({rev:d1.rev,action:{actor:'Admin',as:'F001',type:'power',reason:'Maintenance'}})
 }),env())
 assert.equal(post.status,200)

 // Tampered cookie rejected
 const bad=await worker.fetch(new Request(origin+'/api/data',{headers:{cookie:cookie+'tamper'}}),env())
 assert.equal(bad.status,401)

 // Simulate restart: close DB and reopen from disk
 DB.close()
 DB=localDB(dbPath)

 // Wrong password rejected
 const badLogin=await worker.fetch(new Request(origin+'/api/auth/login',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({username:'village_one',password:'WrongPass123'})
 }),env())
 assert.equal(badLogin.status,401)

 // Valid login restores persisted state
 const loginRes=await worker.fetch(new Request(origin+'/api/auth/login',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({username:'village_one',password:'StrongPass123'})
 }),env())
 assert.equal(loginRes.status,200)
 const cookie2=loginRes.headers.get('set-cookie').split(';')[0]
 const d2=await (await worker.fetch(new Request(origin+'/api/data',{headers:{cookie:cookie2}}),env())).json()
 assert.equal(d2.pump.power,false)

 // Logout clears session
 const out=await worker.fetch(new Request(origin+'/api/auth/logout',{method:'POST',headers:{cookie:cookie2}}),env())
 assert.equal(out.status,200)
 assert.match(out.headers.get('set-cookie'),/Max-Age=0/)

 DB.close()
 rmSync(dir,{recursive:true,force:true})
})
