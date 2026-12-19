import {dictionary} from './words.js'
import {DAY} from './model.js'
export function format(lang){
 const t=k=>dictionary[k]?.[lang==='te'?0:1]&&lang!=='en'?dictionary[k][lang==='te'?0:1]:k
 const date=(n,opt={day:'numeric',month:'short'})=>new Date(n*60000).toLocaleDateString(lang+'-IN',{timeZone:'UTC',...opt})
 const time=n=>(Math.floor(n/60)%12||12)+':'+String(n%60).padStart(2,'0')+' '+(n%DAY<720?'AM':'PM')
 const range=a=>time(a.start)+' – '+time(a.end)
 const dur=(n,long=false)=>!n?'0'+t('h'):[Math.floor(n/60)?Math.floor(n/60)+(long?' '+t(n<120?'hour':'hours'):t('h')):'',n%60?(n%60)+(long?' '+t('min'):t('m')):''].filter(Boolean).join(' ')
 return {t,date,time,range,dur}
}
