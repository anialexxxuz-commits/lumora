'use strict';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let p={};try{p=e.data?.json()||{}}catch{}
 const call=typeof p.tag==='string'&&p.tag.startsWith('call-');
 const title=String(p.title||'Nuo').slice(0,100);
 const body=String(p.body||'Новое уведомление').slice(0,160);
 e.waitUntil(self.registration.showNotification(title,{body,icon:'/nuo-icon.svg',tag:String(p.tag||'nuo').slice(0,100),data:{call},renotify:call,timestamp:Date.now()}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const call=e.notification.data?.call===true;
 const target=new URL(call?'/?incoming=1':'/',self.location.origin).href;
 e.waitUntil((async()=>{
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=clients.find(x=>new URL(x.url).origin===self.location.origin);
  if(client){await client.focus();client.postMessage({type:call?'nuo-incoming':'nuo-notification'});return}
  await self.clients.openWindow(target);
 })());
});
