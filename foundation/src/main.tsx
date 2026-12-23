import type {Root} from 'react-dom/client'
import type {Renderer} from './panels'
import {read,type Bridge,type RPC} from './bridge'
import {tracker} from './tracker'
import {attachmentHTML,download} from './files'
import {editor,edit} from './editor'
import {applyReels} from './playback'

let loading:Promise<Renderer>|undefined
function panels(){
 if(!loading)loading=new Promise<Renderer>((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='/assets/panels.js'
  script.onload=()=>{
   const render=(window as unknown as {renderPanel?:Renderer}).renderPanel
   if(render)resolve(render);else reject(Error('Nuo UI unavailable'))
  }
  script.onerror=()=>reject(Error('Nuo UI offline'))
  document.head.append(script)
 })
 return loading
}
function createFoundation(c:Bridge){
 let root:Root|undefined,last=0
 const rpc:RPC=async(op,x={})=>{
  const {error,data}=await c.db.rpc('nuo_foundation',{op,x});if(error)throw error
  return data
 }
 const track=tracker(c,rpc)
 const cleanup=()=>{last++;if(root){const old=root;root=undefined;old.unmount()}}

 async function show(mode:string,id=''){
  if(!c.uid)return
  const owner=c.uid
  if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{})
  if(!root)c.openSh('<div id="f3-root" class="sbody"><p style="padding:20px">Загрузка…</p></div>')
  const container=document.getElementById('f3-root'),request=++last
  if(!container)return
  try{
   const renderPanel=await panels()
   if(last!==request||!container.isConnected||owner!==c.uid)return
   root=renderPanel(container,{c,id,mode,rpc,show,track},root)
  }catch{
   loading=undefined
   if(last===request){c.closeSh();c.toast('Откройте раздел ещё раз при подключении к сети')}
  }
 }
 document.addEventListener('click',e=>{
  const el=(e.target as HTMLElement)?.closest<HTMLElement>('[data-f3]')
  if(!el||!c.uid)return
  e.stopPropagation();e.preventDefault()
  const key=el.dataset.key||el.closest<HTMLElement>('[data-id]')?.dataset.id||'',mode=el.dataset.f3!
  if(mode==='download'){void download(c,key).catch(()=>c.toast('Файл больше не доступен'));return}
  if(mode==='clear'){el.closest('.reel')?.classList.remove('f3-clear');return}
  show(mode,key)
 },true)
 function observe(){
  track.observe()
  if(c.V.v==='reels')applyReels(c)
  if(c.V.v==='chat')document.querySelector('.chat')?.setAttribute('data-skin',String(read('nuo.theme.'+c.uid+'.'+c.V.chat,0)))
 }
 const bar=()=>`<div class="f3-bar"><button data-f3="home"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M2 19Q7 2 14 16T30 13M2 25Q7 8 14 22T30 19" stroke="white" stroke-width="3" stroke-linecap="round"/></svg><span><strong>Nuo Flow</strong><small>${c.esc(track.taste.mood||'Обзор и сервисы')}</small></span></button><button data-f3="pulse">Пульс</button><button data-f3="radar">Рядом</button></div>`
 return {cleanup,observe,bar,show,sort:track.sort,signal:track.signal,editor,edit:(rd:Parameters<typeof edit>[0])=>edit(rd,c.toast),attachment:(x:Parameters<typeof attachmentHTML>[1],id:string)=>attachmentHTML(c,x,id)}
}
Object.assign(window,{createFoundation})
