// Private per-conversation presence, typing and persisted read receipts.
(function(){
 'use strict';
 let channel=null,conv=null,lastTyping=0,typingTimer=null,epoch=0,connecting=false,readsChannel=null,readsUser=null,readsRetry=null,readsAttempts=0,unreadTimer=null,unreadSeq=0;
 const $=s=>document.querySelector(s);
 const ready=()=>typeof MYID!=='undefined'&&MYID&&typeof sb!=='undefined'&&sb;
 const uuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s||'');
 const active=()=>ready()&&typeof V!=='undefined'&&V.v==='chat'&&V.chat&&CONV[V.chat]&&uuid(CONV[V.chat]);
 function header(text){if(typeof V==='undefined'||String(V.chat||'').startsWith('gc_'))return;const e=$('.chat .chd .tx small');if(e&&text)e.textContent=text}
 function typing(text){let e=$('#nuo-typing');if(!e){const m=$('#msgs');if(!m)return;e=document.createElement('div');e.id='nuo-typing';e.className='sys';e.setAttribute('aria-live','polite');m.after(e)}e.textContent=text||'';e.hidden=!text}
 async function receipt(id){if(!ready()||!uuid(id))return false;try{const {error}=await sb.from('conversation_reads').upsert({conv_id:id,user_id:MYID,last_read_at:new Date().toISOString()},{onConflict:'conv_id,user_id'});if(error)throw error;return true}catch(error){console.warn('[Nuo] read receipt',error.message);return false}}
 async function updateReceipts(id,key){
  const {data,error}=await sb.from('conversation_reads').select('user_id,last_read_at').eq('conv_id',id);
  if(error||!data||!active()||CONV[V.chat]!==id)return;
  const other=data.filter(x=>x.user_id!==MYID).map(x=>Date.parse(x.last_read_at)).filter(Number.isFinite);
  if(!other.length)return;
  const L=S.chats[key]||[];let changed=false;
  L.forEach(m=>{if(m.f==='me'&&m.time<=Math.max(...other)&&!m.rd){m.rd=1;changed=true}});
  if(changed){save();const mine=L.filter(m=>m.f==='me');$('#msgs')?.querySelectorAll('.m.me .tick').forEach((node,i)=>{if(mine[i]?.rd)node.classList.add('rd')})}
 }
 async function refreshUnreadCounts(){
  if(!ready()||typeof SERVER_UNREAD==='undefined')return;
  const user=MYID,seq=++unreadSeq;
  try{
   const {data,error}=await sb.rpc('my_conversation_unread_counts');
   if(error||MYID!==user||seq!==unreadSeq||!data)return;
   const counts=Object.fromEntries(data.map(row=>[row.conv_id,Number(row.unread_count)||0]));
   if(typeof V!=='undefined'&&V.v==='chat'&&CONV[V.chat])counts[CONV[V.chat]]=0;
   SERVER_UNREAD=counts;
   if(typeof badges==='function')badges();
   if(typeof V!=='undefined'&&V.v==='chats'&&typeof render==='function')render(1);
  }catch(e){console.warn('[Nuo] unread sync',e)}
 }
 function scheduleUnreadRefresh(){
  if(unreadTimer)clearTimeout(unreadTimer);
  unreadTimer=setTimeout(()=>{unreadTimer=null;refreshUnreadCounts()},250);
 }
 function syncReadEvent(row){
  if(!ready()||!row||!row.conv_id)return;
  const key=typeof KEYOF!=='undefined'?KEYOF[row.conv_id]:null;
  if(!key)return;
  const at=Date.parse(row.last_read_at)||0;
  const L=S.chats[key]||[];
  if(row.user_id===MYID){
   let changed=false;
   L.forEach(m=>{if(m.f!=='me'&&m.f!=='sys'&&m.time<=at&&m.u){delete m.u;changed=true}});
   S.lastRead[key]=Math.max(S.lastRead[key]||0,at);
   if(changed)save();
   scheduleUnreadRefresh();
  }else{
   let changed=false;
   L.forEach(m=>{if(m.f==='me'&&m.time<=at&&!m.rd){m.rd=1;changed=true}});
   if(changed){save();if(V.v==='chat'&&V.chat===key)updateReceipts(row.conv_id,key)}
  }
 }
 function stopReads(){
  if(unreadTimer){clearTimeout(unreadTimer);unreadTimer=null}
  unreadSeq++;
  if(readsRetry){clearTimeout(readsRetry);readsRetry=null}
  if(readsChannel){const old=readsChannel;readsChannel=null;if(sb)sb.removeChannel(old).catch(()=>{})}
  readsUser=null;readsAttempts=0;
 }
 function watchReads(){
  if(!ready()||!navigator.onLine)return;
  if(readsUser===MYID&&readsChannel)return;
  stopReads();
  readsUser=MYID;
  const user=MYID;
  const ch=sb.channel('nuo-read-sync-'+user)
   .on('postgres_changes',{event:'*',schema:'public',table:'conversation_reads'},e=>{if(MYID===user)syncReadEvent(e.new)})
   .subscribe(status=>{
    if(readsChannel!==ch||MYID!==user)return;
    if(status==='SUBSCRIBED'){readsAttempts=0;return}
    if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)&&!readsRetry&&navigator.onLine){
     const delay=Math.min(30000,1000*Math.pow(2,Math.min(readsAttempts++,5)));
     readsRetry=setTimeout(()=>{readsRetry=null;if(readsChannel===ch&&MYID===user){stopReads();watchReads()}},delay);
    }
   });
  readsChannel=ch;
 }
 function leave(){
  epoch++;if(typingTimer)clearTimeout(typingTimer);typingTimer=null;
  if(channel){const c=channel;channel=null;if(ready())sb.removeChannel(c).catch(()=>{})}
  conv=null;typing('');
 }
 async function enter(){
  if(ready())watchReads();
  if(!ready()||typeof V==='undefined'||V.v!=='chat'||!V.chat){if(channel)leave();return}
  if(!active()){
   if(connecting)return;
   connecting=true;
   const key=V.chat;
   try{if(typeof convFor==='function')await convFor(key)}catch(e){console.warn('[Nuo] conversation unavailable',e)}
   finally{connecting=false}
   if(V.v==='chat'&&V.chat===key&&active())enter();
   return;
  }
  const id=CONV[V.chat],key=V.chat;
  readCurrent();
  if(conv===id&&channel)return;
  leave();conv=id;const token=epoch;
  const ch=sb.channel('nuo-chat:'+id,{config:{private:true,presence:{key:MYID}}});
  channel=ch;
  ch.on('presence',{event:'sync'},()=>{
   if(token!==epoch)return;
   const state=ch.presenceState();const others=Object.keys(state).filter(k=>k!==MYID);
   header(others.length?'В сети':'Не в сети');
  }).on('broadcast',{event:'typing'},({payload})=>{
   if(token!==epoch||!payload||payload.user===MYID)return;
   typing(payload.active?'Печатает…':'');
   if(typingTimer)clearTimeout(typingTimer);
   typingTimer=setTimeout(()=>typing(''),3500);
  }).on('broadcast',{event:'read'},({payload})=>{
   if(token===epoch&&payload?.user!==MYID)updateReceipts(id,key);
  }).subscribe(async status=>{
   if(token!==epoch)return;
   if(status==='SUBSCRIBED'){
    await ch.track({online_at:new Date().toISOString()});
    await readCurrent();updateReceipts(id,key);
   }else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){
    setTimeout(()=>{if(token===epoch&&active()){leave();enter()}},4000);
   }
  });
 }
 async function readCurrent(){
  if(!active())return;
  const id=CONV[V.chat];if(!await receipt(id))return;
  if(typeof SERVER_UNREAD!=='undefined')SERVER_UNREAD[id]=0;
  if(typeof badges==='function')badges();
  if(channel&&conv===id)channel.send({type:'broadcast',event:'read',payload:{user:MYID}}).catch(()=>{});
 }
 document.addEventListener('input',e=>{
  if(e.target?.id!=='ci'||!channel||!active()||conv!==CONV[V.chat])return;
  const now=Date.now();if(now-lastTyping<1200)return;lastTyping=now;
  channel.send({type:'broadcast',event:'typing',payload:{user:MYID,active:true}}).catch(()=>{});
 });
 document.addEventListener('submit',e=>{
  if(e.target?.id==='cf'&&channel)channel.send({type:'broadcast',event:'typing',payload:{user:MYID,active:false}}).catch(()=>{});
 },true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else{watchReads();enter()}});
 window.addEventListener('online',()=>{stopReads();watchReads();enter()});
 window.addEventListener('offline',()=>{leave();stopReads()});
 window.NuoChatLive={enter,readCurrent,leave,watchReads,stopReads};
})();
