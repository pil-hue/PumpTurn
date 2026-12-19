import * as esbuild from 'esbuild'
import {mkdir,cp,readFile,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {makeDownloads} from './package-demo.mjs'
const app=await esbuild.build({entryPoints:['src/app.jsx'],bundle:true,minify:true,outdir:'dist/static',write:false,external:['*.woff2','*.webp'],define:{'process.env.NODE_ENV':'"production"'}})
const files={}
const add=(name,mime,data)=>files['/'+name]=[mime,Buffer.from(data).toString('base64')]
for(const a of app.outputFiles){const name=a.path.split(/[/\\]/).at(-1);add(name,name.endsWith('js')?'application/javascript':'text/css',a.contents)}
add('','text/html; charset=utf-8',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#106344"><meta name="description" content="Plan shared irrigation, verify power cuts and track time owed to each farmer."><title>PumpTurn · Village irrigation</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 38 44'%3E%3Cpath fill='%2310805a' d='M19 1C17 7 2 18 2 27a17 16 0 0 0 34 0C36 18 23 8 19 1Z'/%3E%3C/svg%3E"><link rel="stylesheet" href="/app.css"><script defer src="/app.js"></script></head><body><div id="root"></div></body></html>`)
add('pump.webp','image/webp',await readFile('src/pump.webp'))
for(const [n,p] of Object.entries({dm:'@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal',te:'@fontsource/noto-sans-telugu/files/noto-sans-telugu-telugu-500-normal',hi:'@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-500-normal'}))add(n+'.woff2','font/woff2',await readFile('node_modules/'+p+'.woff2'))
await makeDownloads(files,add)
await esbuild.build({entryPoints:['src/worker.js'],bundle:true,minify:true,platform:'neutral',format:'esm',outfile:'dist/server/index.js',plugins:[{name:'assets',setup(b){
 b.onResolve({filter:/^pumpturn:assets$/},()=>({path:'files',namespace:'db'}))
 b.onLoad({filter:/.*/,namespace:'db'},()=>({contents:JSON.stringify(files),loader:'json'}))
}}]})
if(existsSync('.openai/hosting.json'))await cp('.openai/hosting.json','dist/.openai/hosting.json')
if(existsSync('drizzle'))await cp('drizzle','dist/drizzle',{recursive:true})
for(const [route,[,encoded]] of Object.entries(files)){
 const rel=route==='/'?'index.html':route==='/downloads'?'downloads/index.html':route.slice(1)
 const out='dist/public/'+rel
 await mkdir(out.slice(0,out.lastIndexOf('/')),{recursive:true})
 await writeFile(out,Buffer.from(encoded,'base64'))
}
const worker=(await import('./dist/server/index.js')).default
for(const url of Object.keys(files)){
 const response=await worker.fetch(new Request('http://localhost'+url),{})
 if(!response.ok||!(await response.arrayBuffer()).byteLength)throw Error(url)
}
console.log('Built and checked',Object.keys(files).join(' '))
