(function(){
  if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}
  var ev=null,KEY='lumora-install-hidden';
  function hide(){var b=document.getElementById('lmr-install');if(b)b.remove()}
  function show(){
    if(document.getElementById('lmr-install')||localStorage.getItem(KEY))return;
    var w=document.createElement('div');w.id='lmr-install';
    w.setAttribute('style','position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom));z-index:9999;display:flex;align-items:center;gap:10px;background:#111;color:#fff;padding:10px 12px 10px 14px;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);font:600 14px/1.2 Inter,system-ui,sans-serif;max-width:calc(100% - 24px)');
    w.innerHTML='<img src="/icon-192.png" alt="" width="28" height="28" style="border-radius:8px"><span>Установить Lumora на телефон</span><button type="button" data-i style="border:0;border-radius:10px;padding:8px 12px;background:#0095f6;color:#fff;font:inherit;cursor:pointer">Установить</button><button type="button" data-x aria-label="Скрыть" style="border:0;background:none;color:#aaa;font-size:20px;line-height:1;cursor:pointer;padding:0 2px">×</button>';
    w.querySelector('[data-i]').onclick=function(){if(!ev)return;ev.prompt();ev.userChoice.finally(function(){ev=null;hide()})};
    w.querySelector('[data-x]').onclick=function(){localStorage.setItem(KEY,'1');hide()};
    document.body.appendChild(w);
  }
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e;show()});
  addEventListener('appinstalled',function(){ev=null;hide()});
})();
