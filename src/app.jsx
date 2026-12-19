import React,{useState as state,useEffect,useRef,createContext,useContext} from 'react'
import {createRoot} from 'react-dom/client'
import {House,CalendarDays,BookOpen,LayoutDashboard,Globe2,Bell,ChevronDown,ChevronRight,ChevronLeft,MapPin,Plus,TriangleAlert,CalendarClock,Clock3,ClockAlert,ClockArrowUp,Sprout,Volume2,VolumeX,Check,CheckCheck,CircleCheck,CloudRain,History,Droplet,Droplets,CalendarCheck,UsersRound,Phone,PhoneCall,PhoneOff,MessageSquareText,Send,ShieldCheck,Settings2,SlidersHorizontal,UserRoundPlus,X,Printer,FileDown,UserRound,Radio,Sun,ClipboardList,RefreshCw,Info,Zap,ReceiptText,Undo2,Power,Headset,ListOrdered,NotebookTabs,BadgeCheck} from 'lucide-react'
import {makeDemo,DAY,WEEK,midnight,monday,dateISO,parseDay,timeVal,hhmm,active,member,upcoming,account,impact,loss,used,waiting,free,sum,channels,languages} from './model.js'
import {plan} from './plan.js'
import {load,post,switchGroup,boardOnly,openBoard,login,register,logout,prefs as localStorage} from './client.js'
import {format} from './format.js'
import {downloadWeek} from './pdf.js'
import './style.css'

const names={en:'English',te:'తెలుగు',hi:'हिन्दी'}
const nav=[['Home',House],['Schedule',CalendarDays],['Water history',History],['Village board',LayoutDashboard]]
const statuses=['Completed','In progress','Upcoming','Confirmed','Pending','Verified','Rejected']
const C=createContext(null), ctx=()=>useContext(C)
const days=m=>Array.from({length:7},(_,i)=>m+i*DAY)
const initials=name=>name.split(' ').slice(0,2).map(x=>x[0]).join('')
const Button=({icon:I,children,kind='',...p})=><button type="button" className={'btn '+kind} {...p}>{I&&<I size={19}/>}{children}</button>
const Icon=({icon:I,label,...p})=><button type="button" className="icon" aria-label={label} title={label} {...p}><I size={21}/></button>
function Status({value}){
 const {t}=ctx()
 return <span className={'badge b'+statuses.indexOf(value)}>{value==='Confirmed'?<CircleCheck size={15}/>:<i/>}{t(value)}</span>
}
function Logo(){return <span className="brand"><svg width="35" height="40" viewBox="0 0 38 44" fill="none"><path fill="currentColor" d="M19 1C17 7 2 18 2 27a17 16 0 0 0 34 0C36 18 23 8 19 1Z"/><path d="M3 22c10 2 20 9 24 18M2 29c7 1 14 6 17 14M17 28c4-4 12-7 17-7M23 33c3-3 9-5 13-5" stroke="white" strokeWidth="2.4"/></svg>PumpTurn</span>}
function AuthGate({onSuccess}){
 const [mode,setMode]=state('login'),[username,setUser]=state(''),[password,setPass]=state(''),[msg,setMsg]=state(''),[busy,setBusy]=state(false)
 async function submit(e){
  e.preventDefault();if(busy)return
  setMsg('');setBusy(true)
  try{await (mode==='login'?login:register)(username,password);onSuccess()}
  catch(ex){setMsg(ex.message)}
  finally{setBusy(false)}
 }
 return <div className="loading"><Logo/><form className="card" style={{width:'min(360px,92vw)',textAlign:'left'}} onSubmit={submit}>
  <h2>{mode==='login'?'Sign in to PumpTurn':'Create PumpTurn account'}</h2>
  <label>Username<input name="username" required minLength={3} maxLength={40} autoComplete="username" value={username} onChange={e=>setUser(e.target.value)}/></label>
  <label>Password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPass(e.target.value)}/></label>
  {msg&&<p className="error" role="alert">{msg}</p>}
  <div className="row" style={{marginTop:12}}>
   <button type="submit" className="btn" disabled={busy}>{mode==='login'?'Sign in':'Create account'}</button>
   <button type="button" className="btn white" onClick={()=>{setMode(mode==='login'?'register':'login');setMsg('')}}>{mode==='login'?'New account':'Have an account'}</button>
  </div>
 </form></div>
}
function App(){
 const [s,set]=state(),[err,error]=state(''),[authNeeded,setAuthNeeded]=state(false),[busy,lock]=state(false),[page,show]=state('Home'),[modal,open]=state(null),[lang,locale]=state(localStorage.lang||'en'),[fid,select]=state(localStorage.fid||'F001'),[toast,note]=state(''),[day,choose]=state(),[admin,tab]=state('Requests'),[menu,drop]=state(''),[speaking,speakState]=state(false)
 const read=()=>load().then(d=>{set(d);setAuthNeeded(false);error('')}).catch(e=>{if(e?.status===401){setAuthNeeded(true);error('')}else error('Could not load. Please retry.')})
 useEffect(()=>{read();window.addEventListener('focus',read);return()=>window.removeEventListener('focus',read)},[])
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>note(''),4000);return()=>clearTimeout(timer)},[toast])
 useEffect(()=>{localStorage.lang=lang;document.documentElement.lang=lang},[lang])
 useEffect(()=>{const close=()=>drop('');document.addEventListener('click',close);return()=>document.removeEventListener('click',close)},[])
 useEffect(()=>{error('');window.speechSynthesis?.cancel();speakState(false)},[modal,page])
 if(!s)return authNeeded?<AuthGate onSuccess={read}/>:<div className="loading"><Logo/>{err?<><p>{err}</p><Button onClick={read}>Retry</Button></>:<span className="spinner"/>}</div>
 const {t,date,time,range,dur}=format(lang),today=midnight(s.now)
 if(boardOnly)return <C.Provider value={{s,lang,t,date,time,range,dur,today,day:day??today,choose}}><header><div className="wrap bar"><Logo/><div className="row">{languages.map(l=><button key={l} onClick={()=>locale(l)}>{names[l]}</button>)}</div></div></header><main className="wrap"><Schedule board/></main></C.Provider>
 const farmer=member(s,fid)?.active?member(s,fid):s.farmers.find(x=>x.active),f=farmer.id,next=upcoming(s,f)[0],acc=account(s,f)
 function go(where,d=today,a='Requests'){open(null);drop('');show(where);choose(d);tab(a);window.scrollTo(0,0)}
 function pick(id){select(id);localStorage.fid=id;locale(member(s,id).lang);go('Home')}
 async function act(type,args={},msg='Saved',stay=false){
  if(busy)return
  error('');lock(true)
  try{
   const d=await post(s,{...args,type,actor:page==='Admin'?'Admin':f,as:f})
   set(d)
   if(type==='advance')choose(midnight(d.now))
   if(!stay)open(null)
   if(msg)note(msg)
   return d
  }catch(e){error(e.message);if(e.message==='Schedule changed. Try again.')load().then(set);return null}
  finally{lock(false)}
 }
 function speak(text,voice=lang){
  if(!window.speechSynthesis){note('Audio unavailable on this device');return}
  speechSynthesis.cancel()
  if(speaking&&page==='Home'&&!modal){speakState(false);return}
  const utter=new SpeechSynthesisUtterance(text)
  utter.lang=voice+'-IN';utter.rate=.9
  utter.onend=()=>speakState(false);utter.onerror=e=>{speakState(false);if(!['interrupted','canceled'].includes(e.error))note('Audio unavailable on this device')}
  speakState(true);speechSynthesis.speak(utter)
 }
 const pop=(kind,data={})=>{open({kind,...data});drop('')}
 const dayView=day??today,unread=s.messages.filter(a=>a.f===f&&a.id!==undefined&&Number(a.id.slice(1))>+(localStorage['read'+f]||0))
 const toggle=name=>e=>{e.stopPropagation();drop(menu===name?'':name)}
 return <C.Provider value={{s,f,farmer,lang,t,date,time,range,dur,locale,today,next,acc,go,act,page,pop,modal,close:()=>open(null),pick,day:dayView,choose,admin,tab,speak,speaking,note,busy,error,err}}>
 <header><div className="wrap bar"><button onClick={()=>go('Home')} aria-label="PumpTurn"><Logo/></button>
 <nav>{nav.map(([name,I])=><button key={name} className={page===name?'on':''} onClick={()=>go(name)}><I size={19}/>{t(name)}</button>)}</nav>
 <div className="tools">
 <div className="relative"><button className="lang" onClick={toggle('lang')} aria-expanded={menu==='lang'}><Globe2 size={19}/>{names[lang]}<ChevronDown size={15}/></button>
 {menu==='lang'&&<div className="dropdown">{languages.map(k=><button key={k} onClick={()=>locale(k)}>{names[k]}{k===lang&&<Check size={17}/>}</button>)}</div>}</div>
 <button className="notices" aria-label={t('Notifications')} onClick={()=>{localStorage['read'+f]=s.serial-1;pop('Notifications')}}><Bell size={23}/>{!!unread.length&&<i/>}</button>
 <div className="relative"><button className="profile" aria-label={t('Account menu')} onClick={toggle('me')} aria-expanded={menu==='me'}><span className="avatar">{initials(farmer.name)}</span><ChevronDown size={16}/></button>
 {menu==='me'&&<div className="dropdown"><strong>{farmer.name} · {f}</strong>{[['My profile',UserRound],['Switch farmer',UsersRound],['Register farmer',UserRoundPlus],['SMS & calls',Phone],['Admin',ShieldCheck],['Demo clock',Clock3]].map(([k,I])=><button key={k} onClick={()=>k==='Admin'?go(k):pop(k)}><I size={18}/>{t(k)}</button>)}{s.authMode==='cookie'&&<button onClick={logout}><Undo2 size={18}/>Sign out</button>}</div>}</div></div>
 </div></header>
 <main className="wrap">{page==='Home'?<Home/>:page==='Water history'?<HistoryPage/>:page==='Admin'?<Admin/>:<Schedule board={page==='Village board'}/>}</main>
 <footer className="wrap"><span>{t('Demo clock')} · {date(s.now)} · {time(s.now)} IST</span><div className="row wraprow">{[['SMS & calls',Phone],['Switch farmer',UsersRound],['Demo clock',Clock3],['Admin',ShieldCheck]].map(([k,I])=><Button kind="text" key={k} icon={I} onClick={()=>k==='Admin'?go('Admin'):pop(k)}>{t(k)}</Button>)}</div></footer>
 {modal&&<Dialog key={modal.kind}/>}
 {((err&&!modal)||toast)&&<div className={'toast '+(err&&!modal?'bad':'')} role="status" onClick={()=>{note('');error('')}}>{err&&!modal?<TriangleAlert size={19}/>:<Check size={19}/>}{t(err&&!modal?err:toast)}</div>}
 </C.Provider>
}
function Actions(){
 const {t,pop}=ctx()
 return <div className="row actions"><Button icon={Plus} onClick={()=>pop('Request water')}>{t('Request water')}</Button><Button icon={TriangleAlert} kind="warn" onClick={()=>pop('Report outage')}>{t('Report outage')}</Button></div>
}
function Place(){
 const {s:{pump},t}=ctx()
 return <div className="place"><MapPin size={17}/>{pump.village} <b>·</b> {pump.name}<em/><span className={pump.power?'live':'red'}><i/>{t(pump.power?'Power on':'Power off')}</span></div>
}
function Home(){
 const {s,f,t,farmer,date,pop,next:n,range,dur,today,speak,speaking,go,day}=ctx()
 const queued=waiting(s).filter(a=>a.f===f),reports=s.outages.filter(a=>a.f===f&&a.status==='Pending')
 const when=n&&[midnight(n.start)===today?t('Today'):midnight(n.start)===today+DAY?t('Tomorrow'):date(n.start,{weekday:'long'}),date(n.start)].join(', ')
 return <>
 <div className="headline"><div><h1>{t('Namaste')}, {farmer.name.split(' ')[0]}!</h1><Place/></div><Actions/></div>
 <section className="hero">
 <div className="heroArt"/>
 <div className="heroCopy"><div className="row"><h2>{t(n?.start<=s.now?'Current irrigation turn':'Next irrigation turn')}</h2>{n&&<Status value={n.start<=s.now?'In progress':'Confirmed'}/>}</div>
 {n?<><div className="bigtime">{range(n)}</div>
 <div className="meta"><span><CalendarDays/>{when}</span><em/><span><Clock3/>{dur(n.end-n.start,true)}</span><em/><span><Sprout/>{t(n.field)}</span></div>
 <div className="row"><Button onClick={()=>pop('Turn details',{id:n.id})}>{t('View turn details')}</Button><Button kind="white" icon={speaking?VolumeX:Volume2} onClick={()=>speak([t('Next irrigation turn'),when,range(n),t(n.field),s.pump.name].join('. '))}>{t(speaking?'Stop':'Listen')}</Button></div></>:<><h1>{t('No upcoming turn')}</h1><p>{t(queued.length?'Waiting for approval':'Choose a day and duration.')}</p><Button onClick={()=>pop('Request water')}>{t('Request water')}</Button></>}
 </div></section>
 {n&&s.pump.rain===midnight(n.start)&&<div className="callout"><CloudRain/>{t('Rain expected. Your turn stays confirmed.')}<button onClick={()=>pop('Reschedule',{id:n.id})}>{t('Reschedule')}</button></div>}
 {!!(queued.length+reports.length)&&<button className="callout full" onClick={()=>pop('My requests')}><Clock3/>{t('Waiting for approval')} · {queued.length+reports.length}<ChevronRight/></button>}
 <div className="grid"><section className="card"><div className="cardTop"><h2><CalendarDays/>{t('Pump schedule')}</h2><button className="link" onClick={()=>go('Schedule',day)}>{t('Full schedule')}<ChevronRight/></button></div><Week compact/><TurnRows/></section>
 <div className="stack"><Account/><button className="card service" onClick={()=>pop('SMS & calls')}><span className="tile"><PhoneCall/></span><span><strong>{t('SMS & calls')}</strong><small>{t('Try PumpTurn on a basic phone')}</small></span><ChevronRight/></button></div></div>
 </>
}
function Account(){
 const {acc:a,t,dur,go,page}=ctx()
 const pct=a.allotted?a.used/a.allotted*100:0
 return <section className="card account"><div className="cardTop"><h2><Droplets/>{t('My water account')}</h2>{page==='Home'&&<button className="link" onClick={()=>go('Water history')}>{t('History')}<ChevronRight/></button>}</div>
 <div className="accountFlex"><div className="donut" style={{'--pct':pct+'%','--rest':a.lost?'var(--amber)':'#e6eceb'}}><div><Droplet size={27} strokeWidth={2.3} fill="#e0f1fe"/><b>{dur(a.allotted)}</b><small>{t('Allotted')}</small></div></div>
 <div className="legend">{[['Used',a.used,'green'],['Lost',a.lost,'orange'],['Returned',a.received,'blue']].map(([k,n,c])=><div key={k}><i className={c}/>{t(k)}<b>{dur(n)}</b></div>)}</div></div>
 <div className="balance"><ClockArrowUp size={23}/>{t('Still owed')}<strong>{dur(a.owed)}</strong></div>
 </section>
}
function Week({compact=false}){
 const {today,day,date,t,choose,s,f}=ctx(),start=monday(day)
 return <><div className="spread period"><div>{compact?date(day,{month:'long',year:'numeric'}):date(start)+' – '+date(start+DAY*6,{day:'numeric',month:'short',year:'numeric'})}</div>
 <div className="row">{day!==today&&<button className="link" onClick={()=>choose(today)}>{t('Today')}</button>}<Icon icon={ChevronLeft} label={t('Previous week')} onClick={()=>choose(day-WEEK)}/><Icon icon={ChevronRight} label={t('Next week')} onClick={()=>choose(day+WEEK)}/></div></div>
 <div className="week">{days(start).map(d=><button key={d} onClick={()=>choose(d)} aria-pressed={d===day} className={d===today?'today':''}><span>{date(d,{weekday:'short'})}</span><strong>{new Date(d*60000).getUTCDate()}</strong><i className={active(s).some(a=>midnight(a.start)===d&&a.f===f)?'dot':''}/></button>)}</div></>
}
function TurnRows({board=false,mine=false,admin=false}){
 const {day,t,s,f,range,pop,today,date,dur}=ctx(),rows=active(s).filter(a=>midnight(a.start)===day&&(!mine||a.f===f))
 return <div className="turns"><div className="subheading">{day===today?t('Today'):date(day,{weekday:'long'})}, {date(day)} <span>{rows.length} {t('turns')}</span></div>
 {!rows.length&&<Empty/>}
 {rows.map(a=>{
 const user=member(s,a.f),status=a.end<=s.now?'Completed':a.start<=s.now?'In progress':'Upcoming',lost=loss(s,a)
 const Tag=board?'div':'button'
 return <Tag className={'turn '+(a.f===f&&!board?'myTurn':'')} key={board?a.start:a.id} onClick={board?undefined:()=>pop('Turn details',{id:a.id})}>
 <span className="timing">{range(a)}{a.credit&&<small>{t('Make-up turn')}</small>}</span>
 <span className="person">{!board&&<span className={'mini a'+(+a.f.slice(1)%5)}>{initials(user.name)}</span>}{board?a.f:a.f===f&&!admin?t('You'):user.name}</span>
 {lost?<span className="badge lost">{t('Lost')} {dur(lost)}</span>:<Status value={status}/>}</Tag>
 })}
 </div>
}
function Empty({label='No records yet'}){return <p className="empty">{ctx().t(label)}</p>}
function Tabs({tabs,current,set}){
 const {t}=ctx()
 return <div className="tabs">{tabs.map(a=><button key={a} aria-pressed={current===a} onClick={()=>set(a)}>{t(a)}</button>)}</div>
}
function Line({title,desc,children}){return <div className="line"><div><strong>{title}</strong>{desc&&<small>{desc}</small>}</div>{children}</div>}
function Card({title,icon:I=Info,action,children}){
 const {t}=ctx()
 return <section className="card"><div className="cardTop"><h2><I/>{t(title)}</h2>{action}</div>{children}</section>
}
function Queue({admin=false,mine=false}){
 const {s,f,t,date,dur,pop}=ctx(),list=waiting(s)
 const rows=list.filter(x=>!mine||x.f===f)
 return <>{!rows.length&&<Empty label="No pending requests"/>}{rows.map(a=><Line key={a.id} title={'#'+(list.indexOf(a)+1)+' · '+(a.f===f&&!admin?t('You'):a.f)+' · '+date(a.day)} desc={dur(a.remaining,true)+' · '+t('Pending')+(a.remaining!==a.minutes?' / '+dur(a.minutes):'')}>{admin?<Button kind="white sm" onClick={()=>pop('Review request',{id:a.id})}>{t('Review')}</Button>:<Status value="Pending"/>}</Line>)}</>
}
function TimeBar({day}){
 const {s,t,date,choose}=ctx(),{open,close}=s.pump
 const rows=active(s).filter(a=>midnight(a.start)===day)
 return <button className="chartRow" onClick={()=>choose(day)}><span>{date(day,{weekday:'short'})}</span><span className="track">{rows.map(a=>{
 const l=loss(s,a),u=used(s,a),n=a.end-a.start
 return <span key={a.start} className="barPiece" style={{left:100*(a.start-day-open)/(close-open)+'%',width:100*n/(close-open)+'%'}} title={a.f+' · '+t(a.credit?'Make-up turn':'Allotted')}><i style={{width:100*u/n+'%'}}/><b style={{width:100*l/n+'%'}}/></span>
 })}</span></button>
}
function Schedule({board}){
 const {t,s,day,pop,date,range,time,dur,f,go,today}=ctx()
 const [view,v]=state('All turns'),week=days(monday(day))
 const mask=s.farmers.filter(x=>account(s,x.id).owed)
 const [generating,pending]=state(false)
 async function download(){
  pending(true)
  try{await downloadWeek({s,week,date,time,range,t,dur})}catch{window.print()}finally{pending(false)}
 }
 return <><div className="headline"><div><h1>{t(board?'Village board':'Schedule')}</h1><Place/></div><div className="row wraprow">{board&&!boardOnly&&<Button kind="white" icon={LayoutDashboard} onClick={openBoard}>{t('Open board')}</Button>}{!board&&<Button icon={Plus} onClick={()=>pop('Request water')}>{t('Request water')}</Button>}<Button kind="white" icon={Printer} onClick={()=>window.print()}>{t('Print')}</Button><Button kind="white" icon={FileDown} disabled={generating} onClick={download}>{t('Save PDF')}</Button></div></div>
 <div className="grid screen"><section className="card">{!board&&<Tabs tabs={['All turns','My turns','My requests']} current={view} set={v}/>}
 {view==='My requests'?<Personal/>:<><Week/><TurnRows board={board} mine={view==='My turns'}/></>}</section>
 <div className="stack"><Card icon={CalendarDays} title="Week overview">
 <div className="chart">{week.map(a=><TimeBar day={a} key={a}/>)}</div><div className="keys">{['Allotted','Used','Lost'].map((a,i)=><span key={a}><i className={['blue','green','orange'][i]}/>{t(a)}</span>)}</div>
 <p className="muted">{t('Operating hours')} · {time(s.pump.open)} – {time(s.pump.close)}<br/>{t('Peak hours from')} {time(s.pump.peak)}</p>
 </Card>
 {board?<><Card title="Time owed" icon={ClockArrowUp}>{!mask.length&&<Empty/>}{mask.map(a=><Line key={a.id} title={a.id}>{dur(account(s,a.id).owed)}</Line>)}</Card>
 <Card title="Verified outages" icon={Zap}>{!s.outages.some(o=>o.status==='Verified')&&<Empty/>}{s.outages.filter(o=>o.status==='Verified').map(o=><Line key={o.id} title={t(o.reason)} desc={date(o.start)+' · '+range(o)}><Status value="Verified"/></Line>)}</Card>
 <Card title="Schedule changes" icon={RefreshCw}><Events board/></Card></>:<Card title="Booking queue" icon={ListOrdered}><Queue/></Card>}</div></div>
 <section className="print"><h1>PumpTurn · {s.pump.village} · {s.pump.name}</h1><h2>{date(week[0])} – {date(week[6],{year:'numeric',month:'long',day:'numeric'})} · IST</h2>
 <table><thead><tr>{['Date','Farmer ID','Time','Allotted','Used','Lost','Type'].map(k=><th key={k}>{t(k)}</th>)}</tr></thead><tbody>{active(s).filter(a=>week.includes(midnight(a.start))).map(a=><tr key={a.id}><td>{date(a.start)}</td><td>{a.f}</td><td>{range(a)}</td><td>{dur(a.end-a.start)}</td><td>{dur(used(s,a))}</td><td>{dur(loss(s,a))}</td><td>{t(a.credit?'Make-up turn':'Regular')}</td></tr>)}</tbody></table><p>{t('Updated')} · {date(s.now)} · {time(s.now)}</p></section></>
}
function HistoryPage(){
 const {t,s,f,acc:a,date,dur,range,time,pop}=ctx()
 const rows=active(s).filter(a=>a.f===f&&a.start<s.now).reverse()
 return <><div className="headline"><div><h1>{t('Water history')}</h1><Place/></div><Button icon={TriangleAlert} kind="warn" onClick={()=>pop('Report outage')}>{t('Report outage')}</Button></div>
 <div className="grid"><div className="stack"><Card title="Compensation ledger" icon={BookOpen}>
 <div className="balance">{t('Still owed')}<strong>{dur(a.owed)}</strong></div>
 <p>{t('Only verified losses count. Make-up time stays owed until used.')}</p>
 {active(s).filter(x=>x.f===f&&(x.credit||loss(s,x))).reverse().map(x=><Line key={x.id} title={t(x.credit?'Make-up turn':'Verified loss')} desc={date(x.start)+' · '+range(x)}><b className={x.credit?'live':'red'}>{x.credit?(x.start>=s.now?t('Scheduled')+' · '+dur(x.end-x.start):'− '+dur(used(s,x))):'+ '+dur(loss(s,x))}</b></Line>)}
 </Card><Card title="Turn history" icon={History}>{!rows.length&&<Empty/>}{rows.map(x=><button key={x.id} className="full" onClick={()=>pop('Turn details',{id:x.id})}><Line title={date(x.start)+' · '+range(x)} desc={t('Allotted')+' '+dur(x.end-x.start)+' · '+t('Used')+' '+dur(used(s,x))+' · '+t('Lost')+' '+dur(loss(s,x))}><ChevronRight size={18}/></Line></button>)}</Card></div>
 <div className="stack"><Account/><Card title="Fairness score" icon={BadgeCheck}><h1>{a.score==null?'—':a.score+'%'}</h1><p>{t('Share of elapsed regular time received, including returned minutes. This score never sets your priority.')}</p></Card>
 <Card title="Outage reports" icon={Zap}><ReportList mine/></Card></div></div></>
}
function Personal(){
 const {t,s,f}=ctx()
 return <><h3>{t('Booking queue')}</h3><Queue mine/><h3>{t('Outage reports')}</h3><ReportList mine/><h3>{t('Schedule changes')}</h3>{s.changes.filter(x=>x.f===f).map(x=><Line key={x.id} title={x.reason}><Status value={x.status}/></Line>)}</>
}
function ReportList({mine=false}){
 const {s,f,t,date,range,pop}=ctx()
 const rows=s.outages.filter(a=>!mine||a.f===f)
 return <>{!rows.length&&<Empty/>}{rows.map(o=><button className="full" key={o.id} onClick={()=>pop('Outage details',{id:o.id})}><Line title={date(o.start)+' · '+range(o)} desc={o.f+' · '+t(o.reason)}><Status value={o.status}/></Line></button>)}</>
}
function Events({board=false}){
 const {s,t,date,time}=ctx(),rows=s.audit.filter(x=>!board||['Schedule published','Rescheduled','Released','Absent','Power off','Power on','Verified','Turn approved'].includes(x.type))
 return <>{!rows.length&&<Empty/>}{rows.map((a,i)=><Line key={i} title={t(a.type)+' · '+a.who} desc={date(a.at)+' · '+time(a.at)+(board?'':' · '+a.detail)}/>)}</>
}
function NoticeList({admin=false}){
 const {s,f,t,date,time,range}=ctx(),rows=s.messages.filter(a=>admin||a.f===f)
 return <>{!rows.length&&<Empty/>}{rows.map(a=><Line key={a.id} title={t(a.type)+(a.turn?' · '+date(a.turn.start)+' · '+range(a.turn):'')} desc={[admin?a.f:'',date(a.at),time(a.at),t(a.channel),a.channel==='App'?t('Delivered'):t('Simulated'),a.detail].filter(Boolean).join(' · ')}/>)}</>
}
function Admin(){
 const {admin,tab,s,t,go,date,time,range,dur,pop,today,day,act}=ctx(),p=s.pump
 const shortcuts=[['Requests',waiting(s).length+s.changes.filter(x=>x.status==='Pending').length],['Outages',s.outages.filter(a=>a.status==='Pending').length],['Farmers',s.farmers.filter(a=>a.active).length]]
 return <><div className="headline"><div><h1>{t('Pump administration')}</h1><Place/></div><div className="row wraprow"><Button kind="white" icon={Settings2} onClick={()=>pop('Pump settings')}>{t('Pump settings')}</Button><Button icon={CalendarCheck} onClick={()=>pop('Generate schedule')}>{t('Generate schedule')}</Button></div></div>
 <Tabs tabs={['Requests','Outages','Farmers','Schedule','Balances','Notifications','Audit log']} current={admin} set={tab}/>
 <div className="grid"><Card title={admin} icon={ClipboardList} action={admin==='Farmers'?<Button kind="sm" icon={UserRoundPlus} onClick={()=>pop('Register farmer')}>{t('Add farmer')}</Button>:admin==='Outages'?<Button kind="sm warn" icon={TriangleAlert} onClick={()=>pop('Report outage')}>{t('Report outage')}</Button>:null}>
 {admin==='Requests'?<><h3>{t('Booking queue')}</h3><Queue admin/><h3>{t('Schedule changes')}</h3>{!s.changes.length&&<Empty/>}{s.changes.map(c=><Line key={c.id} title={c.f+' · '+date(c.day)} desc={c.reason}>{c.status==='Pending'?<Button kind="sm white" onClick={()=>pop('Reschedule',{id:c.turn,change:c})}>{t('Review')}</Button>:<Status value={c.status}/>}</Line>)}</>:admin==='Farmers'?s.farmers.map(a=><Line key={a.id} title={a.name+' · '+a.id} desc={(a.active?'':t('Inactive')+' · ')+a.fields.map(b=>t(b.name)+' · '+b.area+' '+t('acres')).join(', ')}><Button kind="sm white" onClick={()=>pop('Edit farmer',{farmer:a})}>{t('Edit')}</Button></Line>):admin==='Schedule'?<><Week/><TurnRows admin/></>:admin==='Outages'?<ReportList/>:admin==='Balances'?s.farmers.map(a=>{const b=account(s,a.id);return <Line key={a.id} title={a.name+' · '+a.id} desc={['Allotted','Used','Lost','Returned','Still owed','Scheduled'].map((k,i)=>t(k)+' '+dur([b.allotted,b.used,b.lost,b.received,b.owed,b.reserved][i])).join(' · ')}><strong>{b.score==null?'—':b.score+'%'}</strong></Line>}):admin==='Notifications'?<NoticeList admin/>:<Events/>}
 </Card>
 <div className="stack"><Card title="Village overview" icon={UsersRound}>{shortcuts.map(([k,n])=><button className="full" key={k} onClick={()=>tab(k)}><Line title={t(k)}><span className="row">{n}<ChevronRight size={18}/></span></Line></button>)}<Line title={t('Operating hours')} desc={time(p.open)+' – '+time(p.close)}/><Line title={t('Weekly make-up limit')} desc={dur(p.cap,true)+' · '+t(p.policy)}/><Button kind="white" icon={Power} onClick={()=>pop(p.power?'Power off':'Power on')}>{t(p.power?'Power off':'Power on')}</Button></Card><Card title="Village groups" icon={UsersRound}>{s.groups?.map(g=><button key={g.id} className="full" onClick={()=>switchGroup(g.id)}><Line title={g.village+' · '+g.pump}>{g.id===(localStorage.group||'demo')?<Check size={20}/>:<ChevronRight size={19}/>}</Line></button>)}<Button kind="white" icon={Plus} onClick={()=>pop('Create group')}>{t('Create group')}</Button></Card><Card title="Demo clock" icon={Clock3}><p>{date(s.now)} · {time(s.now)} IST</p><Button kind="white" onClick={()=>pop('Demo clock')}>{t('Advance time')}</Button></Card></div></div></>
}
function Dialog(){
 const {t,modal:m,close,busy,err}=ctx(),ref=useRef()
 useEffect(()=>{ref.current.showModal();return()=>ref.current?.close()},[])
 const k=m.kind
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(!busy&&e.target===ref.current)close()}} aria-label={t(k)}>
 <div className="inside"><div className="spread modalTop"><h2>{t(k)}</h2><Icon icon={X} label={t('Close')} onClick={close}/></div>
 {k==='SMS & calls'?<PhoneDemo/>:k==='Generate schedule'?<Planner/>:['Register farmer','Edit farmer','My profile'].includes(k)?<FarmerForm/>:k==='Pump settings'?<Settings/>:<Details/>}
 {err&&<p className="error" role="alert">{t(err)}</p>}</div></dialog>
}
function Form({send,children,label='Save',extra,off=false}){
 const {t,busy}=ctx()
 return <form onSubmit={e=>{e.preventDefault();send(Object.fromEntries(new FormData(e.currentTarget)),e.nativeEvent.submitter?.value)}}>
 {children}<div className="buttons">{extra}<button className="btn" disabled={off||busy}>{t(label)}</button></div></form>
}
function Input({label,name,opts,val,optional=false,...props}){
 const {t}=ctx()
 return <label><span>{t(label)}</span>{opts?<select name={name} defaultValue={val} required={!optional} {...props}>{opts.map(x=><option value={Array.isArray(x)?x[0]:x} key={Array.isArray(x)?x[0]:x}>{Array.isArray(x)?x[1]:t(x)}</option>)}</select>:<input name={name} defaultValue={val} required={!optional} {...props}/>}</label>
}
function Reason({val=''}){return <Input label="Reason" name="reason" val={val} maxLength="160"/>}
function Reject(){return <button className="btn warn" value="reject">{ctx().t('Reject')}</button>}
function Details(){
 const {s,f,farmer,modal:m,pop,today,pick,act,t,date,time,range,dur,page,go,close}=ctx()
 const k=m.kind,admin=page==='Admin',a=s.turns.find(x=>x.id===m.id),r=s.requests.find(x=>x.id===m.id),o=s.outages.find(x=>x.id===m.id)
 const future=a&&a.start>=s.now&&!a.removed,can=admin||a?.f===f
 if(k==='Switch farmer')return <>{s.farmers.filter(x=>x.active).map(x=><button className="full" key={x.id} onClick={()=>pick(x.id)}><Line title={x.name} desc={x.id+' · '+names[x.lang]}>{x.id===f?<Check/>:<ChevronRight/>}</Line></button>)}<Button icon={Plus} onClick={()=>pop('Register farmer')}>{t('Register farmer')}</Button></>
 if(k==='Create group')return <Form label="Create group" send={v=>act('createGroup',{name:v.name,village:v.village,open:timeVal(v.open),close:timeVal(v.close),cap:+v.cap*60,policy:v.policy})}>
 <p>{t('First farmer')} · {farmer.name} ({t('My profile')})</p>
 <Input label="Village" name="village"/><Input label="Pump" name="name"/>
 <div className="pair"><Input type="time" name="open" label="Opens" val="06:00"/><Input type="time" name="close" label="Closes" val="18:00"/></div>
 <Input name="policy" label="Allocation" opts={['Area','Equal']}/><Input type="number" label="Make-up hours / week" name="cap" min="0" max="168" step=".25" val="5"/></Form>
 if(k==='Notifications')return <NoticeList/>
 if(k==='My requests')return <Personal/>
 if(k==='Demo clock')return <Form label="Advance time" send={v=>act('advance',{now:parseDay(v.day)+timeVal(v.time)},'Time updated')}>
 <p>{t('Simulate elapsed turns and reminders. Time only moves forward.')}</p><p>{t('Now')} · {date(s.now)} · {time(s.now)} IST</p>
 <div className="pair"><Input label="Date" name="day" type="date" min={dateISO(today)} val={dateISO(today+DAY)}/><Input label="Time" name="time" type="time" val={hhmm(s.now)}/></div></Form>
 if(k==='Request water')return <Booking/>
 if(k==='Report outage')return <Report/>
 if(k==='Turn details'&&a)return <>
 <div className="soft"><Status value={a.removed|| (future?'Confirmed':a.end<=s.now?'Completed':'In progress')}/><h2>{range(a)}</h2><p>{date(a.start,{weekday:'long',day:'numeric',month:'long'})} · {dur(a.end-a.start,true)}</p></div>
 <Line title={member(s,a.f).name} desc={a.f+' · '+t(a.field)}/><Line title={s.pump.name} desc={s.pump.village+' · '+t(a.credit?'Make-up turn':'Regular')}/>
 {a.start<s.now&&<Line title={t('Used')+' · '+dur(used(s,a))} desc={t('Lost')+' · '+dur(loss(s,a))}/>}
 {a.end>midnight(a.start)+s.pump.peak&&<p>{t('Peak hours from')} {time(s.pump.peak)}</p>}
 {can&&future&&<><div className="row wraprow"><Button kind="white" onClick={()=>pop('Reschedule',{id:a.id})}>{t('Reschedule')}</Button><Button kind="warn" onClick={()=>pop('Release turn',{id:a.id})}>{t('Release turn')}</Button></div>
 {a.f===f&&!admin&&<Button kind="full" disabled={a.ack} icon={CheckCheck} onClick={()=>act('ack',{id:a.id},'Attendance confirmed')}>{t(a.ack?'Attendance confirmed':'Confirm attendance')}</Button>}</>}
 {admin&&a.start<=s.now&&a.end>s.now&&<Button kind="warn" onClick={()=>pop('Absent',{id:a.id})}>{t('Mark absent')}</Button>}
 {can&&a.start<s.now&&<Button kind="warn" icon={TriangleAlert} onClick={()=>pop('Report outage',{turn:a})}>{t('Report outage')}</Button>}</>
 if(k==='Reschedule'&&a)return <Form label={admin?'Reschedule':'Send request'} extra={admin&&m.change?<Reject/>:null} send={(v,b)=>act('move',{id:a.id,change:m.change?.id,day:parseDay(v.day),start:timeVal(v.time),reason:v.reason,reject:b==='reject'},admin?'Saved':'Request queued')}>
 <p>{date(a.start)} · {range(a)}</p>{m.change&&<p>{t('Request')} · {m.change.reason}</p>}
 <div className="pair"><Input type="date" name="day" label="New date" min={dateISO(today)} val={dateISO(m.change?.day||midnight(a.start)+DAY)}/><Input type="time" name="time" label="Start time" val={hhmm(m.change?.start??a.start)}/></div><Reason val={m.change?.reason||''}/><p>{t('The original turn stays booked until an admin approves.')}</p></Form>
 if(['Release turn','Absent'].includes(k))return <Form label={k} send={v=>act('release',{id:m.id,absent:k==='Absent',reason:v.reason},'Turn released')}><p>{date(a.start)} · {range(a)}</p><p>{t('No compensation. The next eligible request can use this time.')}</p><Reason/></Form>
 if(k==='Outage details'&&o){
 const rows=impact(s,o)
 return <><Status value={o.status}/><Line title={t(o.reason)} desc={date(o.start)+' · '+time(o.start)+' – '+date(o.end)+' · '+time(o.end)}/>
 <Line title={t('Reported by')+' '+o.f+' · '+t(o.source)} desc={date(o.at)+' · '+time(o.at)}/><Line title={t('Witness')} desc={o.witness||'—'}/>
 <h3>{t(o.status==='Rejected'?'Reported overlap':'Affected turns')}</h3>
 {!rows.length&&<p>{t('No additional minutes lost.')}</p>}
 {rows.map(x=><Line key={x.id} title={x.f+' · '+range(x)} desc={t(x.credit?'Make-up turn':'Regular')}><strong>{dur(x.lost)}</strong></Line>)}
 {o.note&&<p>{t('Decision')} · {o.note}</p>}
 {admin&&o.status==='Pending'&&<Form label="Verify outage" extra={<Reject/>} send={(v,b)=>act('verify',{id:o.id,note:v.reason,reject:b==='reject'},'Decision saved')}><Reason/></Form>}</>
 }
 if(k==='Review request'&&r)return <Form label="Approve turn" extra={<Reject/>} send={(v,b)=>act('approve',{id:r.id,day:parseDay(v.day),start:timeVal(v.time),reason:v.reason,reject:b==='reject'},'Decision saved')}>
 <p>{r.f} · {t(r.field)} · {date(r.day)} · {dur(r.remaining,true)}</p><div className="pair"><Input type="date" name="day" label="Date" val={dateISO(Math.max(today,r.day))}/><Input type="time" name="time" label="Start time" val={hhmm(free(s,Math.max(today,r.day)).find(([x,y])=>y-x>=r.remaining)?.[0]??s.pump.open)}/></div><Reason/></Form>
 if(['Power off','Power on'].includes(k))return <Form label={k} send={v=>act('power',{reason:v.reason})}><p>{t('Power changes are logged separately. Verify an outage to update balances.')}</p><Reason/></Form>
 return <Empty/>
}
function Booking({source='App',done}){
 const {s,f,t,farmer,today,dur,act}=ctx(),[d,set]=state(dateISO(today+1*DAY))
 const available=d?sum(free(s,parseDay(d)),([x,y])=>y-x):0
 return <Form label="Send request" send={async v=>{const r=await act('request',{field:v.field,day:parseDay(v.day),minutes:Math.round(v.hours*60),source},'Request queued',!!done);if(r)done?.(t('Request queued')+' · #'+waiting(r).length)}}>
 <Input label="Field" name="field" opts={farmer.fields.filter(x=>x.active).map(x=>[x.name,t(x.name)+' · '+x.area+' '+t('acres')])}/>
 <div className="pair"><Input label="Date" type="date" name="day" min={dateISO(today)} val={d} onChange={e=>set(e.target.value)}/><Input label="Hours" type="number" name="hours" val={3} min=".25" max="24" step=".25"/></div>
 <p className="soft">{t('Available')} · {dur(available,true)}<br/>{t('Requests join the queue. Wait for a confirmed turn.')}</p></Form>
}
function Report({source='App',done}){
 const {s,t,today,act,modal}=ctx(),a=modal.turn
 const begin=a?.start??today+Math.max(0,Math.min(s.pump.open+60,s.now-today-90)),end=a?Math.min(a.end,s.now):Math.min(s.now,begin+90)
 return <Form label="Submit report" send={async v=>{const r=await act('outage',{start:parseDay(v.startDate)+timeVal(v.start),end:parseDay(v.endDate)+timeVal(v.end),witness:v.witness,reason:v.reason,source},'Sent for verification',!!done);if(r)done?.(t('Sent for verification'))}}>
 <Input label="Reason" name="reason" opts={['Power failure','Pump breakdown','Water interruption']}/>
 <div className="pair"><Input label="Start date" type="date" name="startDate" val={dateISO(begin)} max={dateISO(today)}/><Input label="Start time" type="time" name="start" val={hhmm(begin)}/></div>
 <div className="pair"><Input label="End date" type="date" name="endDate" val={dateISO(end)} max={dateISO(today)}/><Input label="End time" type="time" name="end" val={hhmm(end)}/></div>
 <Input name="witness" label="Witness name or farmer ID" maxLength="80"/><p>{t('Only an admin can verify a report and add lost minutes.')}</p></Form>
}
function FarmerForm(){
 const {s,modal:m,farmer,t,act,lang,pick,page}=ctx(),editing=m.farmer||(m.kind==='My profile'?farmer:null)
 const [fields,more]=state(editing?.fields||[{active:true}])
 return <Form label={editing?'Save':'Register farmer'} send={async v=>{
 const r=await act('farmer',{id:editing?.id,name:v.name,phone:v.phone,channel:v.channel,lang:v.lang,active:v.active!=='off',reason:v.reason,fields:fields.map((a,i)=>({name:v['field'+i],area:+v['area'+i],active:v['status'+i]!=='off'}))})
 if(r&&page!=='Admin')pick(editing?.id||r.farmers.at(-1).id)
 }}>
 <Input label="Farmer name" name="name" val={editing?.name} maxLength="60"/>
 <Input label="Phone number" name="phone" type="tel" pattern="[0-9]{10}" maxLength="10" placeholder="0000000000" val={editing?.phone}/>
 <div className="pair"><Input label="Language" name="lang" val={editing?.lang||lang} opts={s.pump.languages.map(k=>[k,names[k]])}/><Input label="Reminders" name="channel" val={editing?.channel} opts={s.pump.channels}/></div>
 {fields.map((a,i)=><div key={i} className="fieldSet"><div className="pair"><Input name={'field'+i} label="Field" val={a.name} readOnly={!!a.name} maxLength="40"/><Input label="Area (acres)" name={'area'+i} type="number" val={a.area} min="0.01" step=".01"/></div>{editing&&<Input name={'status'+i} label="Field status" opts={['Active','Inactive'].map((k,i)=>[i?'off':'on',t(k)])} val={a.active?'on':'off'}/>}</div>)}
 <Button kind="text" icon={Plus} onClick={()=>more([...fields,{active:true}])}>{t('Add field')}</Button>
 {editing&&page==='Admin'&&<><Input name="active" label="Farmer status" opts={['Active','Inactive'].map((k,i)=>[i?'off':'on',t(k)])} val={editing.active?'on':'off'}/><Reason/></>}</Form>
}
function Settings(){
 const {s,t,act}=ctx(),p=s.pump
 return <Form send={v=>act('settings',{pump:{village:v.village,name:v.name,open:timeVal(v.open),close:timeVal(v.close),peak:timeVal(v.peak),cap:+v.cap*60,policy:v.policy,rain:v.rain?parseDay(v.rain):0,channels:channels.filter(k=>v[k]),languages:languages.filter(k=>v[k])},reason:v.reason})}>
 <div className="pair"><Input label="Village" name="village" val={p.village}/><Input label="Pump" name="name" val={p.name}/></div>
 <div className="pair"><Input type="time" name="open" label="Opens" val={hhmm(p.open)}/><Input type="time" name="close" label="Closes" val={hhmm(p.close)}/></div>
 <div className="pair"><Input name="policy" label="Allocation" opts={['Area','Equal']} val={p.policy}/><Input type="number" label="Make-up hours / week" name="cap" min="0" max="168" step=".25" val={p.cap/60}/></div>
 <div className="pair"><Input name="peak" type="time" label="Peak hours from" val={hhmm(p.peak)}/><Input optional name="rain" type="date" label="Rain alert date" val={p.rain?dateISO(p.rain):''}/></div>
 {[languages,channels].map((g,i)=><div className="row wraprow" key={i}>{g.map(k=><label key={k} className="check"><input type="checkbox" name={k} defaultChecked={(i?p.channels:p.languages).includes(k)}/>{names[k]||t(k)}</label>)}</div>)}<Reason/></Form>
}
function Planner(){
 const {s,t,today,date,range,dur,act,go}=ctx(),[week,set]=state(monday(today)+WEEK),turns=plan(s,week)
 const credit=sum(turns.filter(a=>a.credit),a=>a.end-a.start)
 return <Form label="Publish schedule" off={!turns.length} send={async()=>{if(await act('plan',{week},'Schedule published'))go('Admin',turns[0].start-turns[0].start%DAY,'Schedule')}}>
 <Input label="Week starting" name="week" opts={Array.from({length:12},(_,i)=>monday(today)+i*WEEK).map(a=>[a,date(a,{day:'numeric',month:'long',year:'numeric'})])} val={week} onChange={e=>set(+e.target.value)}/>
 <p>{t('Largest verified balances first, then requests by village policy. Existing turns stay booked.')}</p>
 <div className="soft">{t(s.pump.policy)} · {t('Make-up time')} {dur(credit)} / {dur(s.pump.cap)}<br/>{t('Queued time remaining')} · {dur(sum(waiting(s),a=>a.remaining)-sum(turns.filter(a=>!a.credit),a=>a.end-a.start))}</div>
 {!turns.length&&<Empty label="No eligible requests or available hours"/>}
 {turns.map(a=><Line key={a.start} title={a.f+' · '+date(a.start)+' · '+range(a)} desc={t(a.credit?'Make-up turn':'Regular')+' · '+t(a.field)}>{dur(a.end-a.start)}</Line>)}</Form>
}
function PhoneDemo(){
 const {s,t,range,date,dur,f,farmer,next,act,acc,speak,speaking,lang}=ctx()
 const [mode,setMode]=state('SMS'),[form,enter]=state(''),[chat,setChat]=state([]),[text,type]=state(''),[audio,display]=state(''),[call,toggle]=state(false)
 const turn=next?[t('Next irrigation turn'),t(next.field),date(next.start),range(next)].join(' · '):t('No upcoming turn')
 const owed=t('Still owed')+' · '+dur(acc.owed,true),reply=t('1 Confirm · 2 Release · 3 Help')
 const keys=['Next turn','Time owed','Report outage','Weekly schedule','Call administrator']
 const menu=keys.map((k,i)=>(i+1)+' '+t(k)).join('. ')
 const say=x=>{display(x);speak(x)}
 const done=x=>{enter('');if(mode==='SMS')setChat(q=>[...q,[false,x]]);else say(x)}
 async function help(){if(await act('help',{source:mode},'',true))done(t('Callback requested'))}
 async function send(raw){
 const cmd=raw.trim().toUpperCase()
 if(!cmd)return
 setChat(q=>[...q,[true,raw]]);type('')
 if(cmd==='NEXT')done(turn)
 else if(cmd==='BAL')done(owed)
 else if(cmd==='3')await help()
 else if(cmd==='OUT')enter('Report outage')
 else if(cmd==='BOOK')enter('Request water')
 else if(['1','2'].includes(cmd)&&next&&next.start>=s.now){
 if(cmd==='2'){enter('release');return}
 if(await act('ack',{id:next.id,source:mode},'',true))done(t('Attendance confirmed'))
 }else done(t('Use NEXT, BAL, BOOK or OUT.'))
 }
 const week=active(s).filter(a=>a.start>=midnight(s.now)&&a.start<midnight(s.now)+WEEK).map(a=>a.f+' '+date(a.start)+' '+range(a)).join('. ')
 function key(i){if(i===2)enter('Report outage');else if(i===4)help();else say([turn,owed,'',week||t('No records yet')][i])}
 function end(){window.speechSynthesis?.cancel();toggle(false);display('');enter('')}
 return <><Tabs tabs={['SMS','Voice call']} current={mode} set={x=>{end();setMode(x)}}/><p className="muted">{t('Simulation only. No real messages or calls.')} · {f}</p>
 {form?<><Button kind="text" icon={ChevronLeft} onClick={()=>enter('')}>{t('Back')}</Button>{form==='release'?<><p>{t('No compensation. The next eligible request can use this time.')}</p><Button kind="warn" onClick={async()=>{if(await act('release',{id:next.id,reason:'SMS',source:'SMS'},'',true))done(t('Turn released'))}}>{t('Release turn')}</Button></>:form==='Request water'?<Booking source={mode} done={done}/>:<Report source={mode} done={done}/>}</>:mode==='SMS'?<>
 <div className="thread"><p>{turn}<br/>{reply}</p>{chat.map(([me,a],i)=><p className={me?'mine':''} key={i}>{a}</p>)}</div>
 <div className="chips">{['1','2','3','NEXT','BAL','BOOK','OUT'].map(k=><button key={k} onClick={()=>send(k)}>{k}</button>)}</div>
 <form className="row" onSubmit={e=>{e.preventDefault();send(text)}}><input aria-label="SMS" value={text} onChange={e=>type(e.target.value)} placeholder={t('Type a reply')}/><button className="btn" aria-label={t('Send')}><Send size={20}/></button></form>
 <small>NEXT · {t('Next turn')} &nbsp; BAL · {t('Time owed')}<br/>BOOK · {t('Request water')} &nbsp; OUT · {t('Report outage')}</small></>:<>
 <div className="soft">{audio||t('Listen in your language')}</div>
 {!call?<Button kind="full" icon={PhoneCall} onClick={()=>{toggle(true);say(menu)}}>{t('Start call')}</Button>:<><div className="keypad">{keys.map((k,i)=><button key={k} onClick={()=>key(i)}><b>{i+1}</b>{t(k)}</button>)}<button onClick={()=>say(menu)}><b>0</b>{t('Repeat')}</button></div>
 <Button kind="warn full" icon={PhoneOff} onClick={end}>{t('End call')}</Button></>}</>}</>
}
createRoot(document.querySelector('#root')).render(<App/>)
