import type {Post} from './rank'
export type Attachment={path:string,name:string,size:number}
export type Box={from:string,to:string,nonce:string,body:string,room:string}
export type Message={id:string,f:string,attachment?:Attachment,box?:Box,deleted?:boolean,exp?:number,t?:string}
type User={name:string,handle:string,img?:string,h?:number,fol?:number,bio?:string}
export type Bridge={
 uid:string; db:any; V:{v:string,tab:string,chat:string,prof:string,aura?:string}
 S:{users:Record<string,User>,me:User,posts:Post[],reels:Post[],following:string[],lang:string,settings:{dataSaver?:boolean},blocked:string[],interests:string[],chats:Record<string,Message[]>,disap:Record<string,boolean>,groups:Record<string,{name:string,joined:boolean}>}
 U:(k:string)=>User; vis:(p:Post)=>boolean; findP:(id:string)=>Post|undefined; intHit:(p:Post)=>string|undefined
 esc:(s:string)=>string; when:(n:number)=>string
 EV:{run:(k:string,id?:string)=>void,promoted:(id:string)=>boolean,sync:()=>Promise<void>}
 go:(v:string,state?:Record<string,unknown>)=>void; render:(keep?:number)=>void
 toast:(s:string)=>void; openSh:(html:string)=>void; closeSh:()=>void
 pushMsg:(x:Partial<Message>&{stk?:string})=>void; convFor:(key:string)=>Promise<string>
 nuoWarmTurn:()=>Promise<RTCIceServer[]>; challenge:(tag:string)=>void; startVideo:(f:File,text:string)=>void
 write:(text:string)=>void; getBlob:(k:string)=>Promise<string>; save:()=>void
}
export type RPC=<T=unknown>(op:string,x?:Record<string,unknown>)=>Promise<T>
export type Panel={c:Bridge,rpc:RPC,show:(s:string,id?:string)=>void,id:string}
export function fmt(n:number){return new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:1}).format(n)}
export function read<T>(key:string,fallback:T):T{
 try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}
}
export function store(key:string,v:unknown){try{localStorage.setItem(key,JSON.stringify(v));return true}catch{return false}}
export const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
