import {PDFDocument} from 'pdf-lib'
import {active,DAY,midnight,used,loss,dateISO} from './model.js'
// Use the device text shaper for Telugu and Devanagari. Print mode retains selectable HTML text.
export async function weeklyPdf({s,week,date,time,range,t,dur},canvas){
 const pdf=await PDFDocument.create()
 pdf.setTitle('PumpTurn · '+dateISO(week[0]))
 const rows=active(s).filter(x=>week.includes(midnight(x.start)))
 const pages=Math.max(1,Math.ceil(rows.length/28))
 const W=1240,H=1754
 canvas.width=W*2;canvas.height=H*2
 const c=canvas.getContext('2d')
 c.scale(2,2)
 const label=(str,x,y,size=22,color='#1c332a',weight=500,width=1070)=>{
  c.font=weight+' '+size+'px DM, Telugu, Hindi, sans-serif'
  c.fillStyle=color;c.fillText(str,x,y,width)
 }
 const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 for(let p=0;p<pages;p++){
  fill(0,0,W,H,'white')
  fill(64,65,1112,134,'#10593e')
  label('PumpTurn',90,126,44,'white',750)
  label(s.pump.village+'  ·  '+s.pump.name,91,169,25,'#e2f6e8',500,500)
  label(t('Weekly schedule'),660,123,34,'white',700,465)
  label(date(week[0])+' – '+date(week[6],{day:'numeric',month:'long',year:'numeric'}),660,168,25,'#e2f6e8')
  const cols=[80,226,375,683,815,939,1044,1169]
  const row=(data,y,header=false)=>data.forEach((v,i)=>label(v,cols[i],y,header?21:22,header?'#175638':'#1b3329',header?700:500,cols[i+1]-cols[i]-14))
  fill(64,236,1112,56,'#e4f3e8')
  row(['Date','Farmer ID','Time','Allotted','Used','Lost','Type'].map(t),272,true)
  const display=rows.slice(p*28,p*28+28)
  if(!display.length)label(t('No records yet'),82,346)
  display.forEach((a,i)=>{
   const y=292+46*i
   if(i%2===1)fill(64,y,1112,46,'#f3f7f4')
   fill(64,y+45,1112,1,'#ccdcd3')
   row([date(a.start),a.f,range(a),dur(a.end-a.start),dur(used(s,a)),dur(loss(s,a)),t(a.credit?'Make-up turn':'Regular')],y+31)
  })
  fill(64,1614,1112,2,'#a6bdaf')
  label(t('Updated')+'  ·  '+date(s.now)+'  ·  '+time(s.now)+' IST',68,1666,22,'#426451')
  label((p+1)+' / '+pages,1080,1666,22,'#426451')
  const page=pdf.addPage([595.28,841.89])
  const pic=await pdf.embedJpg(canvas.toDataURL('image/jpeg',.94))
  page.drawImage(pic,{x:0,y:0,width:595.28,height:841.89})
 }
 return pdf.save()
}
export async function downloadWeek(props){
 await document.fonts.ready
 const bytes=await weeklyPdf(props,document.createElement('canvas'))
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}))
 link.download='PumpTurn-'+dateISO(props.week[0])+'.pdf'
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
