import {build} from 'esbuild'
import {zipSync} from 'fflate'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'

const entries=[
 'README.md','.gitignore','build.mjs','dev.mjs','local-db.mjs','package-demo.mjs','package.json','package-lock.json','wrangler.toml',
 'drizzle/0000_village_history.sql','drizzle/0001_users.sql','src/actions.js','src/api.js','src/app.jsx','src/auth.js','src/client.js','src/downloads.html',
 'src/format.js','src/model.js','src/offline.js','src/pdf.js','src/plan.js','src/pump.webp','src/style.css','src/words.js',
 'src/worker.js','tests/engine.test.js','tests/pdf.test.js','tests/system.test.js','tests/download.test.js'
]
const packages=['@fontsource-variable/dm-sans','@fontsource/noto-sans-telugu','@fontsource/noto-sans-devanagari','@pdf-lib/standard-fonts','@pdf-lib/upng','pdf-lib','pdf-lib/node_modules/tslib','pako','react','react-dom','scheduler','lucide-react','fflate']
async function licenses(){
 const all=[]
 for(const name of packages){
  const suffix=name.endsWith('tslib')?'.txt':['pdf-lib','@pdf-lib/standard-fonts'].includes(name)?'.md':''
  all.push(name+'\n'+await readFile('node_modules/'+name+'/LICENSE'+suffix,'utf8'))
 }
 return all.join('\n\n')
}

export async function makeDownloads(files,add){
 const output=await build({
  entryPoints:['src/app.jsx'],write:false,outdir:'dist/portable',minify:true,bundle:true,
  define:{'process.env.NODE_ENV':'"production"'},external:['*.woff2','*.webp'],
  plugins:[{name:'offline-data',setup(b){
   b.onResolve({filter:/^\.\/client\.js$/},()=>({path:resolve('src/offline.js')}))
  }}]
 })
 const js=output.outputFiles.find(a=>a.path.endsWith('.js')).text
 const css=output.outputFiles.find(a=>a.path.endsWith('.css')).text.replace(/url\(["']?([\w.]+\.(?:woff2|webp))["']?\)/g,(_,src)=>{
  const [mime,bytes]=files['/'+src]
  return 'url(data:'+mime+';base64,'+bytes+')'
 })
 const notices=await licenses()
 const shell=Buffer.from(files['/'][1],'base64').toString()
 const html=shell.replace('PumpTurn · Village irrigation','PumpTurn · Offline')
  .replace(/<link rel="stylesheet".*?<\/script>/,()=>'<style>'+css+'</style>')
  .replace('</body>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>\n<!--\n'+notices.replaceAll('--','- -')+'\n-->\n</body>')
 const portable=Buffer.from(html)
 const zip={'PumpTurn/PumpTurn.html':portable,'PumpTurn/THIRD-PARTY-NOTICES.txt':Buffer.from(notices)}
 for(const path of entries)zip['PumpTurn/'+path]=await readFile(path)
 const archive=zipSync(zip,{level:6})
 await mkdir('dist/downloads',{recursive:true})
 await writeFile('dist/downloads/PumpTurn.html',portable)
 await writeFile('dist/downloads/PumpTurn.zip',archive)
 add('downloads','text/html; charset=utf-8',await readFile('src/downloads.html'))
 add('downloads/PumpTurn.html','text/html; charset=utf-8',portable)
 add('downloads/PumpTurn.zip','application/zip',archive)
}
