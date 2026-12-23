import {useState} from 'react'
import {createRoot,type Root} from 'react-dom/client'
import {type Bridge,type RPC,type Panel,read,store,fmt} from './bridge'
import {type Tracker} from './tracker'
import {type Post,tags,fresh} from './rank'
import {Room} from './room'
import {Secret} from './secret'
import {ChatTools} from './chat'
import {Business} from './business'
import {rates} from './editor'
import {applyReels} from './playback'
import {Memory,Mini} from './studio'

const names:Record<string,string>={home:'Обзор Nuo',pulse:'Пульс',radar:'Рядом',worlds:'Миры',flow:'Моя лента',why:'Почему эта публикация',discover:'Новые авторы',reel:'Просмотр',tools:'Инструменты чата',room:'Комната чата',secret:'Секретный чат',order:'Заявка автору',orders:'Мой бизнес',products:'Цифровые материалы',insights:'Аналитика автора',mini:'Мини-приложения',memory:'Воспоминания',twin:'Мой стиль'}
const describe=[
 ['pulse','Популярные темы и челленджи'],['discover','Открывайте новых авторов'],['radar','Посты по названию места'],['worlds','Сообщества и обсуждения'],['flow','Настроение и персонализация'],['twin','Темы для следующего поста'],['memory','Соберите видео из фото'],['insights','Охват и время просмотра'],['orders','Заявки и клиенты'],['products','Материалы за искры'],['mini','Счёт, жеребьёвка и планы']
]
const moods=['Вдохновение','Спокойствие','Драйв','Ностальгия','Мысли']
const challenges=['#МойТашкент','#ОдинКадр','#BirKun','#МойРайон']
const clean=(s:string)=>s.toLowerCase().trim().replace(/[‘’ʻʼ]/g,"'")
type Props=Panel&{track:Tracker,mode:string}
function Item({c,p}:{c:Bridge,p:Post}){
 return <button className="f3-line" data-a="open" data-id={p.id}><span>{p.text?.slice(0,96)||'Публикация'}<small>@{c.U(p.u).handle} · {p.loc||c.when(p.time)}</small></span><strong>›</strong></button>
}
function Main(a:Props){
 const {c,mode,id,track,show,rpc}=a,{S,V}=c
 const [query,set]=useState(''),[tick,refresh]=useState(0)
 if(mode==='tools')return <ChatTools {...a}/>
 if(mode==='secret')return <Secret {...a}/>
 if(mode==='room')return <Room {...a}/>
 if(mode==='memory')return <Memory {...a}/>
 if(mode==='mini')return <Mini {...a}/>
 if(['order','orders','products','insights'].includes(mode))return <Business {...a}/>
 const valid=(p:Post)=>c.vis(p)&&(!p.openAt||p.openAt<=Date.now())
 const all=[...S.posts,...S.reels].filter(valid)
 const actors=mode==='discover'?track.sort(all.filter(p=>p.u!=='me'&&!S.following.includes(p.u))):[]
 const current=c.findP(id)
 if(mode==='home')return <>
  <section className="f3-hero"><small>NUO　/　FLOW</small><h2>Что интересно сегодня?</h2><p>Подберите темы для ленты и откройте авторов, за которыми ещё не следите.</p>
  <button onClick={()=>show('flow')}>Настроить ленту</button></section>
  <div className="f3-grid">{describe.map(([key,sub],i)=><button key={key} onClick={()=>show(key)}><strong>{String(i+1).padStart(2,'0')}</strong><b>{names[key]}</b><small>{sub}</small></button>)}</div>
  <button className="f3-line" onClick={()=>c.EV.run('hub')}>Все сервисы Nuo Universe <strong>›</strong></button></>
 if(mode==='why'&&current)return <><section><h3>{c.U(current.u).name}</h3>
 {(V.v==='feed'&&V.tab!=='for'?['Вы выбрали ленту по времени публикации']:track.why(current)).map(r=><p key={r}>· {r}</p>)}</section>
 <button className="f3-line" onClick={()=>{track.signal(current,4);c.closeSh();c.toast('Будем чаще показывать похожие темы')}} disabled={track.taste.off}>Больше похожего</button>
 <button className="f3-line" onClick={()=>show('flow')}>Управлять рекомендациями</button></>
 if(mode==='flow'){
  const t=track.taste
  const choose=(mood:string)=>{track.change({mood});refresh(tick+1)}
  return <><section><h3>Настроение ленты</h3><div className="f3-chips">{['',...moods].map(m=><button disabled={t.off} aria-pressed={(t.mood||'')===m} key={m} onClick={()=>choose(m)}>{m||'Любое'}</button>)}</div>
  <small>Совпадающие публикации поднимутся выше. Ваши подписки останутся в хронологическом порядке.</small></section>
  <button className="f3-primary" onClick={()=>c.go('feed',{tab:'for',aura:''})}>Смотреть ленту</button>
  <button className="f3-line" onClick={()=>{track.change({off:!t.off});refresh(tick+1);c.render(1)}}>Персонализация <b>{t.off?'Выкл':'Вкл'}</b></button>
  <p>На устройстве учитываются интересы, язык, время просмотра, повторы, пропуски, реакции и сохранения. Сервер хранит просмотры от 2 секунд до 30 дней для сводных отчётов авторов. При отключении новые просмотры не записываются.</p>
  <button className="f3-line" onClick={async()=>{track.change({...fresh(),mood:''});refresh(tick+1);c.render(1);try{await rpc('forget');c.toast('История рекомендаций очищена')}catch{c.toast('На устройстве очищено. Повторите для удаления на сервере.')}}}>Очистить историю рекомендаций</button></>
 }
 if(mode==='discover'){
  const ids=[...new Set(actors.map(p=>p.u))].slice(0,24)
  return <><p>Авторы из вашей ленты, на которых вы ещё не подписаны.</p>
  {ids.map(id=><button className="f3-line" data-a="prof" data-u={id} key={id}><span>{c.U(id).name}<small>@{c.U(id).handle} · {fmt(c.U(id).fol||0)} подписчиков</small></span><strong>›</strong></button>)}
  {!ids.length&&<button className="f3-primary" onClick={()=>c.go('search')}>Найти авторов</button>}</>
 }
 if(mode==='worlds'){
  const groups=Object.entries(S.groups).filter(([,g])=>clean(g.name).includes(clean(query)))
  return <><input placeholder="Название сообщества" value={query} onChange={e=>set(e.target.value)}/>
   <button className="f3-primary" onClick={()=>c.EV.run('community')}>Создать или найти сообщество</button>
   {groups.map(([k,g])=><button className="f3-line" key={k} data-a="grp" data-g={k}>{g.name}<small>{g.joined?'Участвую':'Открыть'}</small></button>)}</>
 }
 const open=all.filter(p=>!p.aud&&!p.excl).sort((a,b)=>b.time-a.time)
 if(mode==='radar'){
  const places=open.filter(p=>p.loc&&clean(String(p.loc)).includes(clean(query)))
  return <><p>Используем только места, которые авторы указали в публикациях. Геолокация телефона не нужна.</p>
  <input placeholder="Город или район" value={query} onChange={e=>set(e.target.value)}/>
  <div className="f3-chips">{[...new Set(open.map(p=>p.loc).filter(Boolean))].slice(0,10).map(v=><button key={v} onClick={()=>set(String(v))}>{v}</button>)}</div>
  {places.slice(0,24).map(p=><Item key={p.id} c={c} p={p}/>)}{!places.length&&<small>Нет публикаций с этим местом</small>}
  <button className="f3-line" onClick={()=>c.go('map')}>Карта публикаций</button></>
 }
 const counts=new Map<string,number>()
 const source=mode==='twin'?all.filter(p=>p.u==='me'):open.filter(p=>Date.now()-p.time<7*86400e3)
 for(const p of source)for(const tag of tags(p))counts.set(tag,(counts.get(tag)||0)+1)
 const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,16)
 if(mode==='twin'){
  const topic=top[0]?.[0]||S.interests[0]||'мой город'
  const examples=['Что я впервые заметил сегодня?','Три вещи, которые я хотел бы знать раньше.','А как бы вы поступили на моём месте?']
  return <><section><h3>Темы ваших публикаций</h3><p>{top.map(v=>v[0]).join(' ')||'Добавьте хэштеги к своим постам, чтобы увидеть свои темы.'}</p><small>Локальные подсказки по вашим тегам и интересам. Вы выбираете, что опубликовать.</small></section>
  {examples.map(v=><button className="f3-line" key={v} onClick={()=>c.write(v+'\n\n'+topic)}>{v} {topic}</button>)}
  <button className="f3-line" onClick={()=>c.EV.run('assistant')}>Открыть помощника</button></>
 }
 if(mode==='pulse'){
  const matches=source.filter(p=>tags(p).includes(clean(query)))
  return <><section className="f3-hero"><small>Челлендж недели</small><h2>{challenges[Math.floor(Date.now()/6048e5)%4]}</h2>
   <button onClick={()=>c.challenge(challenges[Math.floor(Date.now()/6048e5)%4])}>Снять рилс</button></section>
   <h3>Темы за семь дней</h3><small>По доступным публикациям и рилсам в вашей ленте</small>
   <div className="f3-chips">{top.map(([v,n])=><button aria-pressed={query===v} key={v} onClick={()=>set(query===v?'':v)}>{v} · {n}</button>)}</div>
   {!top.length&&<p>Добавьте хэштег к первому рилсу недели.</p>}
   {query&&<button className="f3-primary" onClick={()=>c.challenge(query)}>Участвовать · {query}</button>}
   {(query?matches:source).slice(0,18).map(p=><Item p={p} c={c} key={p.id}/>)}</>
 }
 if(mode==='reel'){
  const section=Array.from(document.querySelectorAll<HTMLElement>('.reel')).find(el=>el.dataset.id===id)
  const speed=read('nuo.speed.'+c.uid,0)
  return <><h3>Скорость воспроизведения</h3><div className="f3-chips">{[0,...rates].map(n=><button key={n} aria-pressed={n===speed} onClick={()=>{store('nuo.speed.'+c.uid,n);applyReels(c);refresh(tick+1)}}>{n?n+'×':'Авторская'}</button>)}</div>
  <button className="f3-line" onClick={()=>{store('nuo.cc.'+c.uid,!read('nuo.cc.'+c.uid,true));applyReels(c);refresh(tick+1)}}>Субтитры <b>{read('nuo.cc.'+c.uid,true)?'Вкл':'Выкл'}</b></button>
  <button className="f3-line" onClick={()=>{c.closeSh();section?.classList.toggle('f3-clear')}}>Скрыть элементы управления</button>
  {document.fullscreenEnabled&&<button className="f3-line" onClick={()=>{c.closeSh();void (document.fullscreenElement?document.exitFullscreen():document.querySelector('#rl')!.requestFullscreen()).catch(()=>c.toast('Браузер не разрешил полный экран'))}}>{document.fullscreenElement?'Выйти из полного экрана':'Полный экран'}</button>}
  <button className="f3-line" onClick={()=>show('pulse')}>Челленджи и тренды</button>
  <button className="f3-line" onClick={()=>show('why',id)}>Почему этот рилс</button></>
 }
 return <p>Материал недоступен</p>
}

function renderPanel(container:HTMLElement,props:Props,previous?:Root){
 const root=previous||createRoot(container),{mode,c,show}=props
 const back=['secret','room'].includes(mode)||mode==='mini'&&c.V.v==='chat'?'tools':'home'
 root.render(<div className="f3" key={mode+props.id}>
  <header>{mode==='home'||mode==='tools'?<span/>:<button aria-label="Назад" onClick={()=>show(back)}>‹</button>}<b>{names[mode]}</b><button onClick={c.closeSh} aria-label="Закрыть">×</button></header>
  <Main {...props}/>
 </div>)
 container.scrollTop=0
 return root
}
Object.assign(window,{renderPanel})
export type Renderer=typeof renderPanel
