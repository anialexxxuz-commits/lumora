export type Post={
 id:string; u:string; text:string; time:number; likes:number; comments:{u:string}[];
 reposts:number; liked?:boolean; saved?:boolean; reposted?:boolean; aura?:string;
 loc?:string; g?:string; category?:string; img?:string; imgs?:string[]; vid?:string;
 cut?:{start?:number;end?:number;speed?:number}; openAt?:number; excl?:boolean; aud?:string
}
type Signal={at:number,ms:number,loops:number,skips:number,depth:number}
type Weight={at:number,w:number}
export type Taste={seen:Record<string,Signal>,weights:Record<string,Weight>,off?:boolean,mood?:string}
export type Profile={follows:Set<string>,lang:string,matched:(p:Post)=>string|undefined,promo:(id:string)=>boolean,taste:Taste}
export const fresh=():Taste=>({seen:{},weights:{}})
const hour=3600000
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
export function tags(p:Post){
 return [...new Set(p.text.toLocaleLowerCase().match(/#[\p{L}\p{N}_]{2,40}/gu)||[])].slice(0,8)
}
export function topics(p:Post){
 return ['@'+p.u,...tags(p),...(p.aura?['~'+p.aura]:[]),...(p.g?['g:'+p.g]:[])]
}
export function language(t:string){
 return /[қғҳў]|[og]['‘ʻʼ’]|(?:^|\s)(?:uchun|bilan|yangi|salom|bugun|mening|toshkent|siz|rahmat)\b/iu.test(t)?'uz':
 /[а-яё]{3}/iu.test(t)?'ru':/[a-z]{3}/i.test(t)?'en':''
}
const aged=(v:Weight|undefined,at:number)=>v?v.w*2**(-Math.max(0,at-v.at)/(hour*24*12)):0
function trim<T extends {at:number}>(obj:Record<string,T>,size:number){
 const ids=Object.keys(obj)
 if(ids.length>size+50)ids.sort((a,b)=>obj[b].at-obj[a].at).slice(size).forEach(k=>delete obj[k])
}
export function learn(t:Taste,p:Post,value:number,at=Date.now()){
 if(t.off||p.u==='me')return
 for(const key of topics(p))t.weights[key]={w:clamp(aged(t.weights[key],at)+value,-12,12),at}
 trim(t.weights,450)
}
export function watch(t:Taste,p:Post,ms:number,depth:number,loops:number,at=Date.now()){
 if(t.off||p.u==='me'||ms<250)return
 const before=t.seen[p.id]
 const skip=ms<1300&&depth<.35
 const initial=!before||at-before.at>hour*6
 t.seen[p.id]={at,ms:Math.min(600000,(before?.ms||0)+ms),depth:Math.max(before?.depth||0,depth),
 loops:(before?.loops||0)+loops,skips:(before?.skips||0)+Number(skip)}
 const value=skip?-.9:Math.min(1.5,ms/9000+depth*.6+Math.min(2,loops)*.3)
 learn(t,p,value*(initial?1:.18),at)
 trim(t.seen,650)
}
export function score(p:Post,ctx:Profile,now:number){
 const {taste:t,follows}=ctx
 const age=clamp((now-p.time)/hour,0,24*365)
 const reasons:string[]=[]
 let points=15/(1+age/32)+Math.min(9,Math.log1p(Math.max(0,p.likes+3*p.comments.length+4*p.reposts))*1.7)
 if(age<12)reasons.push('Свежая публикация')
 if(p.img||p.imgs?.length||p.vid||p.text.length>=45)points+=1
 if(follows.has(p.u)){points+=3;reasons.push('Вы подписаны на автора')}
 if(ctx.promo(p.id)){points+=3;reasons.push('Продвижение за искры')}
 if(!t.off){
  const seen=t.seen[p.id],hit=ctx.matched(p)
  if(hit){points+=6;reasons.push('Ваш интерес · '+hit)}
  if(t.mood&&t.mood===p.aura){points+=12;reasons.push('Совпадает с вашим настроением')}
  if(language(p.text)===ctx.lang.slice(0,2)){points+=1.5;reasons.push('Язык приложения')}
  const keys=topics(p),interest=keys.reduce((a,k)=>a+aged(t.weights[k],now),0)
  points+=clamp(interest,-15,12)
  if(interest>1)reasons.push('Похожие темы вы смотрели или отмечали')
  if(!seen&&!follows.has(p.u)&&!t.weights['@'+p.u]){points+=2.5;reasons.push('Знакомство с новым автором')}
  if(seen)points-=12*Math.exp(-Math.max(0,now-seen.at)/(hour*12))+Math.min(5,seen.skips)
 }
 if(!reasons.length)reasons.push('Публикации из доступной вам ленты')
 return {points,reasons}
}
export function rank(posts:Post[],profile:Profile,now=Date.now()){
 const list=posts.map(p=>({p,...score(p,profile,now)})).sort((a,b)=>b.points-a.points||b.p.time-a.p.time||a.p.id.localeCompare(b.p.id))
 // Look ahead a bounded distance. No extra network requests or quadratic global re-sort.
 const result:Post[]=[]
 for(let i=0;i<list.length;i++){
  let j=i
  while(j<Math.min(list.length,i+8)&&result.slice(-2).some(p=>p.u===list[j].p.u))j++
  if(j>i&&j<Math.min(list.length,i+8))list.splice(i,0,...list.splice(j,1))
  result.push(list[i].p)
 }
 return result
}
export function parseCaptions(source:string){
 const out:[number,number,string][]=[]
 const secs=(s:string)=>s.trim().replace(',','.').split(':').reduce((n,x)=>n*60+Number(x),0)
 for(const block of source.replace(/\r/g,'').split(/\n\s*\n/)){
  const lines=block.trim().split('\n'),idx=lines.findIndex(l=>l.includes('-->'))
  if(idx<0)continue
  const [start,end]=lines[idx].split('-->').map(s=>secs(s.trim().split(/\s+/)[0]))
  const text=lines.slice(idx+1).join(' ').replace(/<[^>]*>/g,'').trim().slice(0,180)
  if(start>=0&&end>start&&end<=86400&&text)out.push([start,end,text])
  if(out.length===100)break
 }
 return out
}
