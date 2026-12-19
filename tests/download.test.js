import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
import worker from '../dist/server/index.js'
const get=path=>worker.fetch(new Request('https://example.test/downloads'+path),{})
test('download links return exactly the offline demo and clean project archive',async()=>{
 const page=await (await get('')).text()
 for(const name of ['PumpTurn.zip','PumpTurn.html']){
  assert.ok(page.includes('href="/downloads/'+name+'"'))
  const res=await get('/'+name)
  assert.equal(res.headers.get('content-disposition'),'attachment; filename="'+name+'"')
  assert.deepEqual(Buffer.from(await res.arrayBuffer()),await readFile('dist/downloads/'+name))
 }
 const zip=unzipSync(await readFile('dist/downloads/PumpTurn.zip'))
 for(const name of ['src/app.jsx','src/worker.js','src/actions.js','README.md','package-lock.json','drizzle/0000_village_history.sql','tests/engine.test.js']){
  assert.ok(zip['PumpTurn/'+name],name)
 }
 for(const file of Object.keys(zip))assert.doesNotMatch(file,/\.openai|\.sqlite|\.env|node_modules|\.git\//)
 const file=Buffer.from(zip['PumpTurn/PumpTurn.html'])
 assert.deepEqual(file,await readFile('dist/downloads/PumpTurn.html'))
 const html=file.toString()
 assert.doesNotMatch(html,/<script[^>]+src=|<link rel="stylesheet"|\/api\/data/)
 assert.match(html,/data:image\/webp;base64/)
 assert.equal(html.match(/data:font\/woff2;base64/g).length,3)
})
