import type {Bridge,Attachment} from './bridge'
export const fileName=(s:string)=>String(s).replace(/[^ \p{L}\p{N}._()-]/gu,'_').slice(-120)
export const allowed=/\.(?:pdf|txt|csv|docx|xlsx|pptx|zip|mp3|mp4|webm|ogg|jpeg|jpg|png|webp)$/i
export function attachmentHTML(c:Bridge,a:Attachment,id:string){
 if(!a||typeof a.name!=='string'||!allowed.test(a.name)||!(a.size>0&&a.size<=10485760))return ''
 return `<button class="f3-file" data-f3="download" data-key="${c.esc(id)}">↓ ${c.esc(fileName(a.name))} · ${Math.ceil(a.size/1024)} КБ</button>`
}
export async function download(c:Bridge,id:string){
 const a=c.S.chats[c.V.chat]?.find(m=>m.id===id&&!m.deleted&&(!m.exp||m.exp>Date.now()))?.attachment
 if(!a||!allowed.test(a.name)||!/^[0-9a-f-]{36}\/[0-9a-f-]{36}$/i.test(a.path))throw Error()
 const {data,error}=await c.db.storage.from('nuo-docs').download(a.path)
 if(error||!data||data.size>10485760)throw Error()
 const name=fileName(a.name)
 const bridge=(window as any).NuoFiles
 if(bridge&&typeof bridge.postMessage==='function'){
  const reader=new FileReader()
  reader.onload=()=>bridge.postMessage(JSON.stringify({name,data:String(reader.result).split(',')[1]}))
  reader.readAsDataURL(data);return
 }
 const url=URL.createObjectURL(data),link=document.createElement('a')
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
