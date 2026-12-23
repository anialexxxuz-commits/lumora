// Nuo service worker: cache only the public app shell, never private/API responses.
const CACHE = 'nuo-shell-flow-v3';
const SHELL = ['/', '/supabase.min.js', '/manifest.webmanifest', '/nuo-icon.svg', '/pwa/icon-192.png', '/pwa/icon-512.png', '/pwa/apple-touch-icon.png', '/evolution/app.js', '/evolution/ui.css', '/assets/foundation.js', '/assets/panels.js', '/assets/flow.css', '/evolution/qrcode.js'];
const SHELL_PATHS = new Set(SHELL);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('lumora-shell-') || key.startsWith('nuo-shell-')).filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Only explicitly public, versioned shell assets may be cached.
  if (request.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match('/')) || Response.error()));
    return;
  }
  if (!SHELL_PATHS.has(url.pathname) || url.search || request.headers.has('authorization')) return;
  event.respondWith(
    fetch(request).then(response => {
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(url.pathname, copy)));
      }
      return response;
    }).catch(async () => (await caches.match(url.pathname)) || Response.error())
  );
});

self.addEventListener('push',e=>{
 let p={};try{p=e.data?.json()||{}}catch{}
 const call=typeof p.tag==='string'&&p.tag.startsWith('call-');
 const title=String(p.title||'Nuo').slice(0,100);
 const body=String(p.body||'Новое уведомление').slice(0,160);
 e.waitUntil(self.registration.showNotification(title,{body,icon:'/pwa/icon-192.png',tag:String(p.tag||'nuo').slice(0,100),data:{call},renotify:call,timestamp:Date.now()}));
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
