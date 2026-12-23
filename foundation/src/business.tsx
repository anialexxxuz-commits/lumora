import {useEffect,useState} from 'react'
import {fmt,type Panel} from './bridge'
type Order={id:string,title:string,seller:string,buyer:string,created:string,note:string,stage:'new'|'accepted'|'done'|'cancelled'}
type Product={id:string,title:string,seller:string,price:number,content?:string,active:boolean,sales:number}
type Insight={post:string,reach:number,impressions:number,seconds:number}
const stageNames={new:'Новая',accepted:'В работе',done:'Выполнена',cancelled:'Отменена'}
export function Business({c,rpc,show,id,mode}:Panel&{mode:string}){
 const [busy,lock]=useState(false),[err,error]=useState(''),[orders,setOrders]=useState<Order[]>([]),[items,setItems]=useState<Product[]>([]),[stats,setStats]=useState<Insight[]>([])
 const [view,choose]=useState(0)
 const [title,name]=useState(''),[content,text]=useState(''),[price,cost]=useState('10')
 const current=c.findP(id)
 const user=(id:string)=>id===c.uid?'Вы':c.U(id).name
 async function action(op='',x?:Record<string,unknown>){
  if(busy)return
  error('');lock(true)
  try{
   if(op)await rpc(op,x)
   if(op==='order'){c.toast('Заявка отправлена');show('orders');return}
   if(mode==='orders')setOrders(await rpc<Order[]>('orders'))
   if(mode==='insights')setStats(await rpc<Insight[]>('insights'))
   if(mode==='products'){
    if(op==='buy'){c.toast('Материал открыт');void c.EV.sync().catch(()=>{})}
    if(op==='publish'){text('');name('');choose(2);c.toast('Материал опубликован')}
    setItems(await rpc<Product[]>('products'))
   }
  }catch{error(op==='order'?'Заявка уже есть или публикация недоступна. Проверьте список заявок.':op==='buy'?'Проверьте баланс искр и доступность материала.':'Не удалось обновить данные. Повторите попытку.')}
  finally{lock(false)}
 }
 useEffect(()=>{void action()},[])
 const tabs=(labels:string[])=><div className="f3-chips">{labels.map((v,i)=><button key={v} aria-pressed={view===i} onClick={()=>choose(i)}>{v}</button>)}</div>
 const active=orders.filter(o=>view===0?o.seller===c.uid:o.buyer===c.uid)
 const products=items.filter(i=>view===0?i.active:view===1?i.content&&i.seller!==c.uid:i.seller===c.uid)
 return <>{err&&<p role="alert">{err}</p>}{busy&&<small>Обновляем данные…</small>}
 {mode==='order'&&current&&<>
 <small>{c.U(current.u).name}</small><h3>{current.text.slice(0,150)}</h3><p>Автор получит ваш профиль и текст заявки. Оплата не требуется.</p>
 <textarea maxLength={500} placeholder="Что вас интересует?" value={content} onChange={e=>text(e.target.value)}/>
 <button disabled={busy||!content.trim()} className="f3-primary" onClick={()=>action('order',{id,text:content.trim()})}>Отправить заявку</button>
 <button className="f3-line" onClick={()=>show('orders')}>Все заявки</button></>}
 {mode==='orders'&&<>
 <div className="f3-chips"><button onClick={()=>c.EV.run('listing','market')}>+ Объявление</button><button onClick={()=>show('products')}>Материалы</button><button onClick={()=>show('insights')}>Статистика</button></div>
 {tabs(['Входящие','Мои заявки','Клиенты'])}
 {view===2?[...new Set(orders.filter(o=>o.seller===c.uid).map(o=>o.buyer))].map(id=><button key={id} className="f3-line" data-a="openchat" data-u={id}>{user(id)} · заявок {orders.filter(o=>o.buyer===id&&o.seller===c.uid).length}</button>):
 active.map(o=><section key={o.id}><small>{stageNames[o.stage]} · {c.when(Date.parse(o.created))}</small>
 <h3>{o.title}</h3><p>{o.note}</p><div className="f3-chips">
 <button data-a="openchat" data-u={view?o.seller:o.buyer}>Чат · {user(view?o.seller:o.buyer)}</button>
 {['new','accepted'].includes(o.stage)&&<>{view===0&&<button disabled={busy} onClick={()=>action('stage',{id:o.id,stage:o.stage==='new'?'accepted':'done'})}>{o.stage==='new'?'Принять':'Завершить'}</button>}
 <button disabled={busy} onClick={()=>action('stage',{id:o.id,stage:'cancelled'})}>Отменить</button></>}</div></section>)}
 {!busy&&!(view===2?orders.filter(o=>o.seller===c.uid):active).length&&<p>Здесь появятся заявки из маркета, вакансий и афиши.</p>}
 </>}
 {mode==='products'&&<>
 <p>Тексты, уроки и шаблоны за искры. Искры действуют только в Nuo, вывести их в деньги нельзя.</p>
 {tabs(['Витрина','Покупки','Продажи','+ Создать'])}
 {view===3?<section><input placeholder="Название материала" value={title} maxLength={80} onChange={e=>name(e.target.value)}/>
 <textarea maxLength={10000} placeholder="Текст после покупки" value={content} onChange={e=>text(e.target.value)}/>
 <label>Цена в искрах<input type="number" value={price} min="1" max="1000" onChange={e=>cost(e.target.value)}/></label>
 <button className="f3-primary" disabled={busy||title.trim().length<2||!content.trim()||+price<1||+price>1000||!Number.isInteger(+price)} onClick={()=>action('publish',{title,content,price:+price})}>Опубликовать</button></section>:
 products.map(i=><section key={i.id}><small>{user(i.seller)} · {i.price} искр {i.active?'':'· Снят с продажи'}</small><h3>{i.title}</h3>
 {i.content?<details><summary>Открыть материал</summary><p>{i.content}</p></details>:<button className="f3-primary" disabled={busy} onClick={()=>{if(confirm('Купить «'+i.title+'» за '+i.price+' искр?'))void action('buy',{id:i.id,price:i.price})}}>Купить за {i.price} искр</button>}
 {i.seller===c.uid&&<><small>Продано · {i.sales} шт. · {i.sales*i.price} искр</small>
 {i.active&&<button className="f3-line" disabled={busy} onClick={()=>action('retire',{id:i.id})}>Снять с продажи</button>}</>}</section>)}
 {view!==3&&!products.length&&!busy&&<p>Здесь пока нет материалов.</p>}</>}
 {mode==='insights'&&<>
 <section className="f3-hero"><small>За 30 дней · до 100 публикаций</small>
 <h2>{fmt(Math.round(stats.reduce((s,i)=>s+i.seconds,0)/60))} мин просмотра</h2>
 <p>Учитываем просмотры от двух секунд. Для каждой публикации берём самый длинный сеанс зрителя за день. Свои просмотры исключены.</p></section>
 {!stats.length&&!busy&&<p>Первые данные появятся после просмотров других пользователей с включённой статистикой.</p>}
 {stats.map(i=><section key={i.post}><h3>{c.findP(i.post)?.text?.slice(0,100)||'Публикация · '+i.post.slice(0,6)}</h3>
 <meter min="0" max={Math.max(1,...stats.map(s=>s.reach))} value={i.reach}/><small>Зрители · {fmt(i.reach)}　 Среднее время · {Math.round(i.seconds/i.impressions)} с</small></section>)}
 <button className="f3-line" onClick={()=>c.EV.run('studio')}>Студия автора</button></>}
 </>}
