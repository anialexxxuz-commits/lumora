import {parseCaptions} from './rank'
export const rates=[.5,.75,1,1.25,1.5,2]
type Draft={type:string,cut?:{speed?:number,cues?:[number,number,string][]}}
export function edit(rd:Draft,toast:(s:string)=>void){
 if(rd.type!=='v')return
 const file=document.querySelector<HTMLInputElement>('#f3-cues')
 const rate=document.querySelector<HTMLSelectElement>('#f3-rate')
 const video=document.querySelector<HTMLVideoElement>('#sh video')
 if(!file||!rate||!video)return
 rate.value=String(rd.cut?.speed||1)
 rate.onchange=()=>{video.playbackRate=Number(rate.value);rd.cut={...rd.cut,speed:Number(rate.value)}}
 video.playbackRate=Number(rate.value)
 file.onchange=async()=>{
  const f=file.files?.[0];if(!f)return
  try{
   if(f.size>200000)throw Error()
   const cues=parseCaptions(await f.text());if(!cues.length)throw Error()
   rd.cut={...rd.cut,cues}
   toast('Загружено субтитров · '+cues.length)
  }catch{toast('Выберите SRT или VTT до 200 КБ')}
 }
}
export const editor=`<div class="f3-edit"><label>Скорость<select id="f3-rate">${rates.map(n=>`<option value="${n}">${n}×</option>`).join('')}</select></label><label>Субтитры · SRT или VTT, до 100 строк<input type="file" accept=".vtt,.srt,text/vtt" id="f3-cues"></label></div>`
