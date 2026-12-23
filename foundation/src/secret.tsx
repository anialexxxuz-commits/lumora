import nacl from 'tweetnacl'
import {useEffect,useState} from 'react'
import {read,store,type Box,type Panel} from './bridge'
const b64=(v:Uint8Array)=>btoa(String.fromCharCode(...v))
const bytes=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
async function fingerprint(key:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
 return Array.from(new Uint8Array(hash).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('').match(/.{4}/g)?.join(' ')
}
type Pair=ReturnType<typeof nacl.box.keyPair>
function open(b:Box,own:boolean,room:string,pair:Pair,peer:string){
 try{
  if(b.room!==room||b.from!==(own?b64(pair.publicKey):peer)||b.to!==(own?peer:b64(pair.publicKey)))return
  const plain=nacl.box.open(bytes(b.body),bytes(b.nonce),bytes(peer),pair.secretKey)
  if(!plain)return
  const v=JSON.parse(new TextDecoder().decode(plain))
  if(v.room===room&&v.sender===b.from&&typeof v.text==='string')return v.text
 }catch{}
}
export function Secret({c,rpc}:Panel){
 const k=c.V.chat,local='nuo.box.'+c.uid,pin=local+'.peer.'+k
 const [pair,setPair]=useState<Pair>(),[room,setRoom]=useState(''),[keys,setKeys]=useState<Record<string,string>>({})
 const [prints,setPrints]=useState<string[]>([]),[trusted,setTrusted]=useState(read<string>(pin,'')),[err,error]=useState(''),[busy,setBusy]=useState(false)
 const [,redraw]=useState(0)
 const mine=keys[c.uid],peer=keys[k],match=pair&&mine===b64(pair.publicKey)
 async function load(register=false){
  try{
   setBusy(true);error('')
   const id=await c.convFor(k);setRoom(id)
   let secret=read(local,'')
   if(register&&!secret){
    secret=b64(nacl.box.keyPair().secretKey)
    if(!store(local,secret))throw Error()
   }
   const kp=secret?nacl.box.keyPair.fromSecretKey(bytes(secret)):undefined
   setPair(kp)
   const data=register&&kp?await rpc<Record<string,string>>('register',{id,pub:b64(kp.publicKey),replace:mine}):await rpc<Record<string,string>>('keys',{id})
   setKeys(data);setPrints(await Promise.all([data[c.uid],data[k]].map(async v=>v?await fingerprint(v)||'':'—')))
  }catch{error('Не удалось проверить ключи. Сообщение не отправлено.');setKeys({})}
  finally{setBusy(false)}
 }
 useEffect(()=>{void load();const t=setInterval(()=>redraw(n=>n+1),1500);return()=>clearInterval(t)},[])
 async function send(input:HTMLTextAreaElement){
  if(!match||!peer||trusted!==peer||!input.value.trim()||busy)return
  setBusy(true)
  try{
   const check=await rpc<Record<string,string>>('keys',{id:room})
   if(check[c.uid]!==mine||check[k]!==peer){await load();error('Ключи сменились. Сверьте коды ещё раз.');return}
   if(c.V.chat!==k||!input.isConnected)return
   const nonce=nacl.randomBytes(nacl.box.nonceLength)
   const data=new TextEncoder().encode(JSON.stringify({text:input.value.trim(),room,sender:mine}))
   const body=nacl.box(data,nonce,bytes(peer),pair.secretKey)
   c.pushMsg({t:'🔒 Секретное сообщение',box:{room,nonce:b64(nonce),body:b64(body),from:mine,to:peer}})
   input.value='';error('')
  }catch{error('Отправка не удалась. Проверьте связь и ключи.')}finally{setBusy(false)}
 }
 return <><p>Только текст в этом окне шифруется на устройстве. Работает на одном устройстве для каждого профиля. При очистке данных старые сообщения могут стать недоступны.</p>
 {err&&<p role="alert">{err}</p>}
 {room&&!match&&<button disabled={busy} className="f3-primary" onClick={()=>{if(!mine||confirm('Сменить ключ профиля? Старые диалоги на новом устройстве не откроются.'))void load(true)}}>{mine?'Сменить устройство':'Активировать на этом телефоне'}</button>}
 {match&&<section><small>Ваш код</small><code>{prints[0]}</code><small>Код собеседника</small><code>{prints[1]}</code>
 {!peer?<p>Другу тоже нужно активировать секретный чат.</p>:trusted!==peer?<><p>{trusted?'Ключ изменился. ':''}Сравните оба кода при личной встрече или во время звонка.</p>
 <button className="f3-primary" onClick={()=>{if(store(pin,peer))setTrusted(peer);else error('Не удалось запомнить ключ')}}>Коды совпадают</button></>:null}</section>}
 <button disabled={busy} className="f3-line" onClick={()=>load()}>Проверить ключи</button>
 {match&&peer&&trusted===peer&&<>
 {(c.S.chats[k]||[]).filter(m=>m.box&&!m.deleted&&(!m.exp||m.exp>Date.now())).slice(-50).map(m=><section key={m.id}><small>{m.f==='me'?'Вы':c.U(k).name}</small><p>{open(m.box!,m.f==='me',room,pair,peer)||'Не удалось расшифровать'}</p></section>)}
 <form onSubmit={e=>{e.preventDefault();void send(e.currentTarget.elements.namedItem('secret') as HTMLTextAreaElement)}}><textarea name="secret" maxLength={2000} autoComplete="off" spellCheck={false} placeholder="Секретное сообщение" required/>
 <button disabled={busy} className="f3-primary">Зашифровать и отправить</button></form></>}
 </>
}
