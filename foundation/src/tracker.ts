import {score,fresh,rank,learn,watch,type Post,type Taste} from './rank'
import {read,store,type Bridge,type RPC} from './bridge'
type Sample={p:Post,at:number,ms:number,depth:number,loops:number,last:number,v:HTMLVideoElement|null}
export function tracker(c:Bridge,rpc:RPC){
 let t=fresh(),key='',timer=0,observer:IntersectionObserver|undefined,reportTimer=0,reporting=false
 let pending=new Map<string,number>()
 const ready=()=>{
  const target='nuo.flow.3.'+c.uid
  if(target===key)return
  active.clear();pending=new Map();key=target
  t=c.uid?read<Taste>(key,fresh()):fresh()
  if(!t.weights||!t.seen)t=fresh()
 }
 const persist=()=>{clearTimeout(timer);timer=window.setTimeout(()=>store(key,t),350)}
 const profile=()=>{ready();return {taste:t,lang:c.S.lang||'ru',follows:new Set(c.S.following),matched:c.intHit,promo:c.EV.promoted}}
 const active=new Map<Element,Sample>()
 function tick(){
  const now=performance.now(),paused=document.hidden||document.querySelector('#sh.open,#av.open,#ev-guard,#ev-stage,#auth.open,#call.open')
  for(const a of active.values()){
   const elapsed=now-a.at;a.at=now
   if(paused||elapsed>1800||a.v&&(a.v.paused||a.v.readyState<2))continue
   a.ms+=elapsed
   if(a.v?.duration){
    const t=a.v.currentTime,d=Math.min(a.v.duration,Number(a.p.cut?.end)||Infinity),s=Number(a.p.cut?.start)||0
    if(a.last>=d*.85&&t<a.last-1&&t<s+1.4)a.loops++
    a.depth=Math.min(1,Math.max(a.depth,(t-s)/Math.max(.1,d-s)));a.last=t
   }
  }
 }
 async function flush(){
  if(reporting||!pending.size||!c.uid||t.off||!navigator.onLine)return
  const queue=pending,events=[...queue].slice(0,25).map(([id,sec])=>({id,sec}))
  reporting=true
  try{await rpc('watch',{events});for(const e of events)if(queue.get(e.id)===e.sec)queue.delete(e.id)}catch{}finally{reporting=false}
 }
 function record(el:Element,skip=true){
  const s=active.get(el)
  active.delete(el)
  if(!s||(!skip&&s.ms<1500)||t.off||s.p.u==='me')return
  watch(t,s.p,s.ms,s.depth,s.loops)
  if(s.ms>=2000){const sec=Math.floor(s.ms/1000);pending.set(s.p.id,Math.min(600,Math.max(sec,pending.get(s.p.id)||0)))}
  persist()
 }
 function observe(){
  ready();observer?.disconnect();tick()
  for(const el of active.keys())record(el,false)
  clearInterval(reportTimer)
  if(!c.uid||t.off||!['feed','reels'].includes(c.V.v))return
  const stamp=key,io=new IntersectionObserver(es=>{
   if(stamp!==key||observer!==io)return
   tick()
   for(const e of es){
    const el=e.target as HTMLElement,p=c.findP(el.dataset.id||'')
    const visible=e.isIntersecting&&e.intersectionRect.height>=.52*Math.min(innerHeight,e.boundingClientRect.height)
    if(!visible||!p){record(el);continue}
    if(!active.has(el))active.set(el,{p,at:performance.now(),ms:0,depth:0,loops:0,last:0,v:el.querySelector('video')})
   }
  },{threshold:[0,.2,.35,.52,.65,.9]})
  observer=io
  document.querySelectorAll('#view article.post,#rl .reel').forEach(el=>io.observe(el))
  reportTimer=window.setInterval(tick,500)
 }
 setInterval(()=>{if(!document.hidden)void flush()},15000)
 const finish=()=>{
  tick()
  for(const [el,s] of [...active]){record(el,false);s.ms=0;s.depth=0;s.loops=0;active.set(el,s)}
  if(c.uid&&key)store(key,t)
  void flush()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();else tick()})
 window.addEventListener('pagehide',finish)
 return {observe,get taste(){ready();return t},
  sort:(ps:Post[])=>rank(ps,profile()),why:(p:Post)=>score(p,profile(),Date.now()).reasons,
  signal:(p:Post,w:number)=>{ready();learn(t,p,w);persist()},
  change:(v:Partial<Taste>)=>{
   ready();if(v.off||v.seen){active.clear();pending.clear()}
   Object.assign(t,v);store(key,t)
  }
 }
}
export type Tracker=ReturnType<typeof tracker>
