(function(){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return;
  var HID='lumora-push-hidden',done=null,KEY=null;
  function g(){try{return (typeof sb!=='undefined'&&sb&&typeof MYID!=='undefined'&&MYID)?{sb:sb,id:MYID}:null}catch(e){return null}}
  function prefs(){try{var s=S.settings;return{nLike:s.nLike!==false,nCmt:s.nCmt!==false,nFol:s.nFol!==false,nMsg:s.nMsg!==false}}catch(e){return{}}}
  function b64(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var r=atob(s),a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
  function same(buf,k){if(!buf)return true;var a=new Uint8Array(buf);if(a.length!==k.length)return false;for(var i=0;i<a.length;i++)if(a[i]!==k[i])return false;return true}
  async function key(c){if(KEY)return KEY;var r=await c.sb.functions.invoke('push',{body:{action:'key'}});if(r.error||!r.data||!r.data.key)throw r.error||new Error('no key');return KEY=r.data.key}
  async function sub(c){
    var reg=await navigator.serviceWorker.ready,k=b64(await key(c)),s=await reg.pushManager.getSubscription();
    if(s&&!same(s.options&&s.options.applicationServerKey,k)){await s.unsubscribe();s=null}
    if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});
    var j=s.toJSON(),r=await c.sb.rpc('save_push',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_prefs:prefs()});
    if(r.error)throw r.error;
  }
  function hide(){var b=document.getElementById('lmr-push');if(b)b.remove()}
  function bar(c){
    if(document.getElementById('lmr-push')||localStorage.getItem(HID)||Notification.permission!=='default')return;
    var w=document.createElement('div');w.id='lmr-push';
    w.setAttribute('style','position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top));z-index:9999;display:flex;align-items:center;gap:10px;background:#111;color:#fff;padding:10px 12px 10px 14px;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);font:600 14px/1.2 Inter,system-ui,sans-serif;max-width:calc(100% - 24px)');
    w.innerHTML='<span>Получать уведомления о сообщениях и лайках?</span><button type="button" data-i style="border:0;border-radius:10px;padding:8px 12px;background:#0095f6;color:#fff;font:inherit;cursor:pointer;white-space:nowrap">Включить</button><button type="button" data-x aria-label="Скрыть" style="border:0;background:none;color:#aaa;font-size:20px;line-height:1;cursor:pointer;padding:0 2px">×</button>';
    w.querySelector('[data-i]').onclick=function(){hide();Notification.requestPermission().then(function(p){
      if(p==='granted')sub(c).then(function(){try{toast('Уведомления включены')}catch(e){}}).catch(function(e){console.warn('push',e);try{toast('Не удалось включить уведомления')}catch(_){}});
      else localStorage.setItem(HID,'1');
    })};
    w.querySelector('[data-x]').onclick=function(){localStorage.setItem(HID,'1');hide()};
    document.body.appendChild(w);
  }
  function run(c){if(Notification.permission==='granted')sub(c).catch(function(e){console.warn('push',e)});else if(Notification.permission==='default')setTimeout(function(){bar(c)},4000)}
  setInterval(function(){var c=g();if(c&&c.id!==done){done=c.id;run(c)}},1500);
  window.lmrPushOff=async function(){try{var reg=await navigator.serviceWorker.getRegistration(),s=reg&&await reg.pushManager.getSubscription(),c=g();if(s){if(c)await c.sb.rpc('drop_push',{p_endpoint:s.endpoint});await s.unsubscribe()}}catch(e){}};
})();
