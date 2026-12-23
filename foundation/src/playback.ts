import {read,type Bridge} from './bridge'
import {rates} from './editor'
export function applyReels(c:Bridge){
 const speed=read<number>('nuo.speed.'+c.uid,0)
 document.querySelector('#rl')?.classList.toggle('f3-sub-off',!read('nuo.cc.'+c.uid,true))
 document.querySelectorAll<HTMLVideoElement>('#rl video').forEach(v=>{
  const p=c.findP(v.closest<HTMLElement>('.reel')?.dataset.id||'')
  const n=speed||Number(p?.cut?.speed)
  v.defaultPlaybackRate=v.playbackRate=rates.includes(n)?n:1
 })
}
