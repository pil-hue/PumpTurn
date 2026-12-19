import {localDB} from './local-db.mjs'
import http from 'node:http'
import './build.mjs'
import worker from './dist/server/index.js'
const env={DB:localDB('local.sqlite')}
const option=(k,f)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:f
http.createServer(async(req,res)=>{
 try{
 const url='http://'+req.headers.host+req.url
 const chunks=[];for await(const x of req)chunks.push(x)
 const resp=await worker.fetch(new Request(url,{headers:{...req.headers,'oai-authenticated-user-id':'local-demo'},method:req.method,body:chunks.length?Buffer.concat(chunks):undefined}),env)
 res.writeHead(resp.status,Object.fromEntries(resp.headers));res.end(Buffer.from(await resp.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(+option('--port',process.env.PORT||4173),option('--host','127.0.0.1'))
