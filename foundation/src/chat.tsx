import {useEffect,useState} from 'react'
import {read,store,type Panel} from './bridge'
type Job={id:string,due:string,note:string,failed:boolean}
import {fileName,allowed} from './files'
export function ChatTools({c,rpc,show}:Panel){
 const k=c.V.chat,group=k.startsWith('gc_'),[busy,lock]=useState(false),[err,error]=useState('')
 const [jobs,set]=useState<Job[]>([]),[note,text]=useState(''),[due,date]=useState('')
 const [file,select]=useState<File>()
 async function run(fn:()=>Promise<void>){
  if(busy)return
  lock(true);error('')
  try{await fn()}catch{error('Не удалось выполнить действие. Проверьте подключение, дату и доступ к чату.')}finally{lock(false)}
 }
 async function refresh(id:string){set(await rpc<Job[]>('queue',{id}))}
 useEffect(()=>{if(k!=='me')void run(async()=>refresh(await c.convFor(k)))},[])
 const themeKey='nuo.theme.'+c.uid+'.'+k
 const [theme,choose]=useState(read(themeKey,0))
 const [stickers,setStickers]=useState(0)
 const packs=['✨ 🌙 🌅 🌊 🌌 ⚡ ☁️ 🌿','🤩 🫠 😭 🥳 🥹 🫶 🫡 🤝','🥘 🍇 🍉 🍑 🫖 🥟 🥐 🍒']
 return <>
 {err&&<p role="alert">{err}</p>}
 <section><h3>Комната чата</h3><small>До 4 человек · вход через это меню</small>
 <div className="f3-chips"><button onClick={()=>show('room','audio')}>Аудио</button><button onClick={()=>show('room','video')}>Видео</button>{!group&&k!=='me'&&<button onClick={()=>show('secret')}>Секретный чат</button>}</div></section>
 <section><h3>Отправить файл</h3><small>До 10 МБ · документы, архивы, музыка, фото и видео</small>
 <input aria-label="Файл" type="file" onChange={e=>select(e.target.files?.[0])}/>
 {file&&<button className="f3-primary" disabled={busy} onClick={()=>{
  if(!allowed.test(file.name)||!file.size||file.size>10485760){error('Выберите файл до 10 МБ в поддерживаемом формате');return}
  void run(async()=>{
   const path=c.uid+'/'+crypto.randomUUID(),name=fileName(file.name)
   await c.convFor(k)
   const bucket=c.db.storage.from('nuo-docs')
   const {error}=await bucket.upload(path,file.slice(0,file.size,'application/octet-stream'),{contentType:'application/octet-stream'})
   if(error)throw error
   if(c.V.chat!==k||!document.querySelector('#f3-root')){await bucket.remove([path]);return}
   c.closeSh();c.pushMsg({attachment:{path,size:file.size,name},t:'📎 '+name})
  })
 }}>{busy?'Загрузка…':'Отправить'}</button>}</section>
 <section><h3>Отправить позже</h3>
 <textarea maxLength={4000} placeholder="Текст сообщения" value={note} onChange={e=>text(e.target.value)}/>
 <input type="datetime-local" aria-label="Дата и время" value={due} onChange={e=>date(e.target.value)}/>
 <small>По времени телефона · до 90 дней. Отправка с сервера в течение минуты после выбранного времени.</small>
 <button className="f3-primary" disabled={!due||!note.trim()||busy} onClick={()=>run(async()=>{
  const at=Date.parse(due)
  if(!Number.isFinite(at)||at<Date.now()||at-Date.now()>90*86400e3){error('Укажите будущее время в пределах 90 дней');return}
  const id=await c.convFor(k);await rpc('later',{id,text:note.trim(),due:new Date(at).toISOString(),vanish:!!c.S.disap[k]})
  text('');date('');c.toast('Сообщение запланировано');await refresh(id)
 })}>Запланировать</button>
 {jobs.map(j=><div key={j.id}><small>{j.failed?'Не доставлено':c.when(Date.parse(j.due))}</small><p>{j.note}</p><button className="f3-line" disabled={busy} onClick={()=>run(async()=>{const id=await c.convFor(k);await rpc('cancel',{id,message:j.id});await refresh(id)})}>Отменить</button></div>)}</section>
 <section><h3>Тема чата на устройстве</h3><div className="f3-chips">{['Системная','Сирень','Океан','Персик'].map((v,i)=><button key={i} aria-pressed={theme===i} onClick={()=>{choose(i);store(themeKey,i);document.querySelector('.chat')?.setAttribute('data-skin',String(i))}}>{v}</button>)}</div></section>
 <section><h3>Стикеры</h3><div className="f3-chips">{['Природа','Эмоции','Еда'].map((v,i)=><button key={i} aria-pressed={stickers===i} onClick={()=>setStickers(i)}>{v}</button>)}</div>
 <div className="f3-pack">{packs[stickers].split(' ').map(v=><button key={v} onClick={()=>{c.closeSh();c.pushMsg({stk:v})}}>{v}</button>)}</div></section>
 <button className="f3-line" onClick={()=>show('mini')}>Мини-приложения</button>
 </>
}
