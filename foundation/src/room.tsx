import {useEffect,useRef,useState} from 'react'
import type {Panel} from './bridge'
type Peer={pc:RTCPeerConnection,stream:MediaStream,ice:RTCIceCandidateInit[]}
type Signal={from:string,to:string,sdp?:RTCSessionDescriptionInit,ice?:RTCIceCandidateInit,bye?:boolean}
function Tile({stream,mine}:{stream:MediaStream,mine:boolean}){
 const ref=useRef<HTMLVideoElement>(null)
 useEffect(()=>{const el=ref.current!;el.srcObject=stream;return ()=>{el.srcObject=null}},[stream])
 return <div><video playsInline muted={mine} autoPlay controls={!mine} ref={ref}/><small>{mine?'Вы':'Участник чата'}</small></div>
}
export function Room({c,id}:Panel){
 const [mine,setMine]=useState<MediaStream>(),[peers,setPeers]=useState<Peer[]>([]),[status,setStatus]=useState('Подключение…')
 const [mic,setMic]=useState(true),[cam,setCam]=useState(id==='video')
 useEffect(()=>{
  let live=true,local:MediaStream|undefined,ch:any,joined=false
  const other=new Map<string,Peer>(),my=crypto.randomUUID()
  const waiting=new Map<string,Signal[]>()
  let timeout=0
  function statusText(){
   if(!live||!joined)return
   const ready=[...other.values()].filter(p=>p.pc.connectionState==='connected').length
   if(ready){clearTimeout(timeout);setStatus('На связи · '+(ready+1))}
   else if(!other.size){clearTimeout(timeout);timeout=0;setStatus('Ждём участников. Откройте комнату в этом чате на другом телефоне.')}
   else if(!timeout){
    setStatus('Устанавливаем соединение…')
    timeout=window.setTimeout(()=>{if(live)setStatus('Не удалось установить связь. Проверьте сеть и войдите ещё раз.')},18000)
   }
  }
  function remove(key:string){const p=other.get(key);if(p){other.delete(key);p.pc.close();p.stream.getTracks().forEach(t=>t.stop());if(live)setPeers([...other.values()])}}
  const send=(to:string,value:Partial<Signal>)=>ch.send({type:'broadcast',event:'rtc3',payload:{to,from:my,...value}})
  function end(){
   live=false;clearTimeout(timeout);waiting.clear()
   if(ch&&joined)void send('*',{bye:true})
   other.forEach((_,k)=>remove(k))
   if(ch)void c.db.removeChannel(ch)
   local?.getTracks().forEach(t=>t.stop())
  }
  async function start(){
   const [room,turn]=await Promise.all([c.convFor(c.V.chat),c.nuoWarmTurn().catch(()=>[])])
   if(!live)return
   local=await navigator.mediaDevices.getUserMedia({audio:true,video:id==='video'?{width:{ideal:480},height:{ideal:360},facingMode:'user'}:false})
   if(!live){local.getTracks().forEach(t=>t.stop());return}
   setMine(local)
   ch=c.db.channel('nuo-chat:'+room+':conference',{config:{private:true,presence:{key:my}}})
   const ids=()=>{
    const state=ch.presenceState()
    return Object.keys(state).sort((a,b)=>(Number(state[a]?.[0]?.at)||0)-(Number(state[b]?.[0]?.at)||0)||a.localeCompare(b)).slice(0,4)
   }
   const peer=(key:string)=>{
    const existing=other.get(key);if(existing)return existing
    if(!local||other.size>=3||key===my||!ids().includes(key))return
    const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'},...turn]})
    const p:Peer={pc,ice:[],stream:new MediaStream()};other.set(key,p);statusText()
    for(const t of local.getTracks())pc.addTrack(t,local)
    if(!local.getVideoTracks().length)pc.addTransceiver('video',{direction:'recvonly'})
    pc.onicecandidate=e=>{if(e.candidate&&live)void send(key,{ice:e.candidate.toJSON()})}
    pc.ontrack=e=>{p.stream.addTrack(e.track);if(live)setPeers([...other.values()])}
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'){remove(key);if(live)setStatus('Нет связи. Перезайдите в комнату.')}else statusText()}
    return p
   }
   const fail=()=>{if(live)setStatus('Нет соединения. Откройте комнату ещё раз.')}
   async function sync(){
    if(!live)return
    const keys=ids()
    other.forEach((_,key)=>{if(!keys.includes(key))remove(key)})
    if(keys.length===4&&!keys.includes(my)&&ch.presenceState()[my]){setStatus('Комната заполнена · до 4 участников');end();setMine(undefined);setPeers([]);return}
    for(const key of keys){
     const buf=waiting.get(key)
     if(buf){waiting.delete(key);for(const s of buf)await receive(s)}
    }
    statusText()
    for(const key of keys)if(my<key&&!other.has(key)){
     const p=peer(key);if(!p)continue
     await p.pc.setLocalDescription(await p.pc.createOffer())
     if(live)await send(key,{sdp:p.pc.localDescription!})
    }
   }
   async function receive(s:Signal){
    if(!live||!s||s.from===my)return
    if(s.bye){remove(s.from);statusText();return}
    if(s.to!==my||typeof s.from!=='string')return
    if(!ids().includes(s.from)){
     const buf=waiting.get(s.from)||[]
     if(waiting.size<5&&buf.length<40){buf.push(s);waiting.set(s.from,buf)}
     return
    }
    const p=peer(s.from);if(!p)return
    if(s.ice){if(p.pc.remoteDescription)await p.pc.addIceCandidate(s.ice);else p.ice.push(s.ice);return}
    if(!s.sdp)return
    await p.pc.setRemoteDescription(s.sdp)
    for(const ice of p.ice.splice(0))await p.pc.addIceCandidate(ice)
    if(s.sdp.type==='offer'){
     await p.pc.setLocalDescription(await p.pc.createAnswer())
     if(live)await send(s.from,{sdp:p.pc.localDescription!})
    }
   }
   ch.on('broadcast',{event:'rtc3'},({payload}:{payload:Signal})=>receive(payload).catch(fail))
     .on('presence',{event:'sync'},()=>sync().catch(fail)).subscribe(async (s:string)=>{
      if(!live)return
      if(s==='SUBSCRIBED'){joined=true;await ch.track({at:Date.now()})}
      if(['TIMED_OUT','CHANNEL_ERROR','CLOSED'].includes(s)){fail();end();setMine(undefined);setPeers([])}
     })
  }
  start().catch(()=>{if(live){setStatus('Проверьте разрешения камеры, микрофона и подключение.');end()}})
  addEventListener('pagehide',end)
  return ()=>{removeEventListener('pagehide',end);end()}
 },[])
 return <><p role="status">{status}</p><section className="f3-streams">{mine&&<Tile stream={mine} mine/>}{peers.map(p=><Tile key={p.stream.id} stream={p.stream} mine={false}/>)}</section>
 <div className="f3-chips">{mine&&<button onClick={()=>{mine.getAudioTracks().forEach(t=>t.enabled=!mic);setMic(!mic)}}>{mic?'Выключить микрофон':'Включить микрофон'}</button>}
 {!!mine?.getVideoTracks().length&&<button onClick={()=>{mine.getVideoTracks().forEach(t=>t.enabled=!cam);setCam(!cam)}}>{cam?'Скрыть видео':'Включить видео'}</button>}</div>
 <button className="f3-primary danger" onClick={c.closeSh}>Покинуть комнату</button></>
}
