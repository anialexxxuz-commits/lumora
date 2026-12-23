import {useEffect,useRef,useState} from 'react'
import type {Panel} from './bridge'
export function Memory({c}:Panel){
 const canvas=useRef<HTMLCanvasElement>(null),cancel=useRef<()=>void>(()=>{})
 const [photos,choose]=useState<File[]>([]),[title,rename]=useState('Мой день'),[status,info]=useState(''),[busy,lock]=useState(false)
 const mime=typeof MediaRecorder!=='undefined'&&['video/webm;codecs=vp8','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t))
 useEffect(()=>()=>cancel.current(),[])
 async function create(){
  const cn=canvas.current
  if(!cn||!mime||busy||photos.length<2)return
  const ctx=cn.getContext('2d')!
  let alive=true,rec:MediaRecorder|undefined,stream:MediaStream|undefined
  cancel.current=()=>{alive=false;if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop())}
  lock(true);info('Собираем видео. Оставьте окно открытым.')
  try{
   stream=cn.captureStream(24)
   rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2200000})
   const parts:Blob[]=[]
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   let bad=false;rec.onerror=()=>{bad=true}
   const finished=new Promise<void>(r=>rec!.onstop=()=>r())
   for(const [i,f] of photos.entries()){
    const im=await createImageBitmap(f,{resizeWidth:900})
    if(!alive){im.close();return}
    const aspect=im.width/im.height,h=Math.min(1150,720/aspect),w=h*aspect
    ctx.fillStyle='#12182f';ctx.fillRect(0,0,720,1280)
    ctx.drawImage(im,(720-w)/2,560-h/2,w,h);im.close()
    ctx.fillStyle='#12182f';ctx.fillRect(0,1120,720,160)
    ctx.fillStyle='#fff';ctx.font='bold 34px sans-serif';ctx.fillText(title||'Nuo',36,1194,640)
    ctx.fillStyle='#afbdff';ctx.font='22px sans-serif';ctx.fillText('nuo   /   '+(i+1)+'   ·   '+photos.length,36,1242)
    if(!i)rec.start()
    info('Кадр '+(i+1)+' из '+photos.length)
    for(let n=0;n<20;n++){
     if(!alive)return
     if(bad||document.hidden)throw Error()
     ctx.fillStyle='#667cff';ctx.fillRect(0,1274,36*(n+1),6)
     await new Promise(r=>setTimeout(r,100))
    }
   }
   if(!alive)return
   rec.stop();await finished
   stream.getTracks().forEach(t=>t.stop())
   if(!parts.length||bad)throw Error()
   const type=mime.split(';')[0]
   if(alive)c.startVideo(new File(parts,'memory.'+type.split('/')[1],{type}),title)
  }catch{cancel.current();info('Не удалось собрать видео. Выберите фотографии меньшего размера и оставьте окно открытым.');lock(false)}
 }
 return <><p>Соберите рилс из 2–8 фотографий. Каждый кадр длится две секунды. Сначала посмотрите результат, затем решите, публиковать ли его.</p>
 {mime&&HTMLCanvasElement.prototype.captureStream!==undefined?<><input disabled={busy} aria-label="Фотографии" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>choose([...e.target.files||[]].slice(0,8))}/>
 <input disabled={busy} value={title} onChange={e=>rename(e.target.value)} maxLength={60} aria-label="Название"/>
 <canvas hidden={!busy} ref={canvas} width="720" height="1280"/><small>{status}</small>
 <button className="f3-primary" disabled={photos.length<2||busy} onClick={create}>Собрать рилс · {photos.length*2} с</button></>:<p>Запись видео в этом браузере недоступна. Откройте Nuo в Chrome на Android.</p>}</>
}
export function Mini({c}:Panel){
 const [total,setTotal]=useState(''),[people,setPeople]=useState('2'),[note,text]=useState(''),[tool,change]=useState(0)
 const [items,update]=useState<string[]>([])
 const who=items.join(', ')
 const price=Number(total)/Number(people)
 const result=tool===0?(Number(total)>0&&+people>=1&&+people<=1000&&Number.isInteger(+people)&&Number.isFinite(price)?'По '+Math.ceil(price).toLocaleString('ru-RU')+' сум с человека · '+people+' чел.':''):tool===1?who:note.trim()&&'План встречи\n'+note.trim().split('\n').map(v=>'□ '+v.trim()).join('\n')
 return <><div className="f3-chips">{['Разделить счёт','Жеребьёвка','План встречи'].map((v,i)=><button key={i} aria-pressed={i===tool} onClick={()=>change(i)}>{v}</button>)}</div>
 {tool===0?<><input type="number" min="1" placeholder="Общая сумма, сум" value={total} onChange={e=>setTotal(e.target.value)}/><label>Участников<input type="number" min="1" max="1000" value={people} onChange={e=>setPeople(e.target.value)}/></label></>:<>
 <textarea maxLength={500} placeholder={tool===1?'Имена, каждое с новой строки':'Каждый пункт с новой строки'} value={note} onChange={e=>{text(e.target.value);update([])}}/>
 {tool===1&&<button className="f3-line" onClick={()=>{const list=note.split('\n').map(v=>v.trim()).filter(Boolean);for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}update(list)}}>Перемешать</button>}</>}
 {result&&<section><p>{result}</p><button className="f3-primary" onClick={()=>{
 if(c.V.v==='chat'){c.closeSh();const input=document.querySelector<HTMLInputElement>('#ci');if(input){input.value=result;input.dispatchEvent(new Event('input',{bubbles:true}))}}
 else c.write(result)
 }}>{c.V.v==='chat'?'Вставить в чат':'В черновик поста'}</button></section>}</>
}
