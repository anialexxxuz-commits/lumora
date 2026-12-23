'use strict';
window.createEvolution=function(ctx){
 const {$,esc,ic,av,U,S,V,save,q,toast,openSh,closeSh,go,render,refresh,findP,vis,when,ago,API,readImg,MUS,playMus,stopMus,allPosts,postHTML,nuoWarmTurn}=ctx;
 const user=()=>ctx.uid, db=()=>ctx.db, who=id=>id==='me'?user():id, key=id=>id===user()?'me':id;
 const rpc=(op,args={})=>q(db().rpc('nuo_evolution',{op,args}));
 const room=(op,args={})=>q(db().rpc('nuo_room',{op,args}));
 const idOK=x=>/^[0-9a-f-]{36}$/i.test(x);
 const safe=url=>typeof url==='string'&&/^https:\/\//.test(url)?esc(url):'';
 const cash=()=>Number(S.wallet)||0;
 const premium=()=>Date.parse(state.premium)>Date.now();
 const note=t=>`<p>${esc(t)}</p>`;
 const action=(x,t,id='',cls='btn ghost')=>`<button type="button" class="${cls}" data-ev="${x}" data-id="${esc(id)}">${t}</button>`;
 const main=(x,t,id)=>action(x,t,id,'btn');
 const line=(x,icon,t,sub='',id='')=>action(x,ic(icon,21)+`<span>${esc(t)}<small>${esc(sub)}</small></span>`+ic('chev',17),id,'ev-link');
 const tile=(x,icon,t,sub,id='')=>action(x,ic(icon,25)+`${esc(t)}<small>${esc(sub)}</small>`,id,'ev-tile');
 const checkbox=(id,t,on=false)=>`<label class="ev-check"><input id="${id}" type="checkbox" ${on?'checked':''}>${esc(t)}</label>`;
 const person=(id,sub='',chat=false)=>`<button class="ev-link" data-a="${chat?'openchat':'prof'}" data-u="${esc(key(id))}">${av(key(id),40)}<span>${esc(U(key(id)).name)}<small>${esc(sub||'@'+U(key(id)).handle)}</small></span>${ic(chat?'chat':'chev',20)}</button>`;
 let state={},rooms=[],pageObserver,watchObserver,loadEpoch=0,uiId=0,timer,score=0,stopPage=null;
 const island=document.createElement('button');island.id='ev-island';island.hidden=true;document.body.append(island);
 function notify(t,x,delay=3200){if(S.settings.island===false){toast(t);return}clearTimeout(timer);island.innerHTML=ic('spark',18)+esc(t);island.hidden=false;island.onclick=()=>{island.hidden=true;x?.()};timer=setTimeout(()=>island.hidden=true,delay)}
 function cleanup(){uiId++;stopPage?.();stopPage=null}
 function sheet(title,body,back='hub'){
  openSh(`<div id="ev-head">${back?action(back,ic('back',20),'',''):'<button disabled></button>'}<b>${esc(title)}</b><button data-a="close" aria-label="Закрыть">${ic('x',20)}</button></div><div class="sbody ev">${body}</div>`);
  const b=$('#ev-head button');if(b)b.setAttribute('aria-label','Назад');
 }
 const actions={};
 async function run(x,id='',el=null){
  if(!actions[x]||el?.disabled)return;
  if(el)el.disabled=true;
  try{await actions[x](id,el)}catch(e){console.warn('[Nuo]',x,e?.message);toast(e?.message||'Не удалось выполнить действие')}finally{if(el)el.disabled=false}
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('button,[data-ev]');if(!b)return;
  if(S.settings.haptics&&!S.settings.reduceMotion)navigator.vibrate?.(9);
  if(!b.dataset.ev)return;
  e.stopPropagation();e.preventDefault();run(b.dataset.ev,b.dataset.id,b);
 },true);
 async function sync(){
  const [st,list]=await Promise.all([rpc('state'),room('list').catch(()=>[])]);
  state=st;rooms=list;S.lives=list.map(x=>key(x.host)).filter(x=>x!=='me');S.wallet=Number(st.balance);S.subs=Object.keys(st.subs||{});S.verifyReq=!!st.requested;
  if(st.config?.accent&&!S.settings.customAccent)document.documentElement.style.setProperty('--pri',st.config.accent);
  if(st.config?.maintenance&&!st.owner){
   if(!$('#ev-maint'))document.body.insertAdjacentHTML('beforeend',`<div id="ev-maint"><div id="ev-guard"><div class="ev"><h2>Nuo обновляется</h2>${note(st.announcement||'Возвращайтесь чуть позже.') }${main('reload','Проверить снова')}</div></div></div>`);
  }else $('#ev-maint')?.remove();
 }
 actions.reload=()=>location.reload();
 function hub(){
  sheet('Nuo Universe',`<button data-f3="home" class="f3-launch">Nuo Flow · обзор и сервисы <b>↗</b></button><div class="ev-hero"><small>NUO  /  STUDIO</small><h2>Создавайте вместе</h2><p>Посты, рилсы, ауры и прямые эфиры</p>${action('studio','Открыть студию','','btn')}</div>
  <div class="ev-grid">
   ${tile('digest','bolt','Мой день','Сводка и рекомендации')}
   ${tile('passport','user','Паспорт','Профиль и QR-код','me')}
   ${tile('rooms','video','В эфире',rooms.length+' комнат · Together')}
   ${tile('music','music','Музыка','Звуки и ремиксы')}
   ${tile('market','bag','Маркет','Витрины авторов')}
   ${tile('jobs','edit','Работа','Вакансии и проекты')}
   ${tile('events','map','События','Афиша и карта')}
   ${tile('community','users','Созвездия','Группы и каналы')}
   ${tile('wallet','spark','Искры',cash()+' ✦ · '+(premium()?'Premium':'Кошелёк'))}
   ${tile('caps','clock','Капсулы','Письма в будущее')}
   ${tile('history','archive','История','Рилсы и воспоминания')}
   ${tile('games','grid','Игры','Найди пары')}
   ${state.config?.labs!==false?tile('nearby','heart','Знакомства','18+ · по городу')+tile('assistant','star','Эдис','Помощник автора'):''}
  </div>${line('security','lock','Защита и устройства') }${state.moderator?line('panel','crown',state.owner?'Панель владельца':'Модерация'):''}`,'');
 }
 actions.hub=hub;
 actions.studio=()=>sheet('Nuo Studio',`<div class="f3-profile"><button data-f3="insights">Аналитика</button><button data-f3="memory">Из фото</button><button data-f3="twin">Мой стиль</button></div><div class="ev-grid">${tile('post','img','Публикация','Фотографии и опросы')+tile('reel','reels','Рилс','Видео и ремиксы')+tile('aura','circle','Аура','История на 24 часа')+tile('live','video','Эфир','До 4 зрителей')}</div>
 ${line('drafts','edit','Черновики',S.drafts.length+' сохранено на устройстве')+line('campaign','mega','Продвижение','Позиции в ленте за искры')+line('stats','chart','Статистика','Профиль и публикации')+line('assistant','star','Эдис','Описание, идеи и перевод')}
 <h3>Запланировано</h3>${items(S.posts.filter(p=>p.u==='me'&&p.time>Date.now()))}`);
 function items(arr,empty='Здесь пока пусто'){
  return arr.map(p=>`<button class="ev-link" data-a="open" data-id="${esc(p.id)}">${av(p.u,38)}<span>${esc((p.text||p.music||'Фото').slice(0,85))}<small>@${esc(U(p.u).handle)} · ${esc(when(p.time))}</small></span>${ic('chev',16)}</button>`).join('')||note(empty)
 }
 const native=(x,attrs={})=>{const b=document.createElement('button');b.hidden=true;Object.assign(b.dataset,{a:x,...attrs});document.body.append(b);b.click();b.remove()};
 Object.assign(actions,{post:()=>ctx.compose(),reel:()=>ctx.reelComposer(),aura:()=>ctx.auraEditor(),drafts:()=>S.drafts.length?native('drafts'):toast('Нет черновиков'),stats:()=>go('stats'),community:()=>go('feed',{tab:'grp',aura:''}),map:()=>go('map',{loc:''}),settings:()=>go('settings'),notifications:()=>go('notifs'),inbox:()=>go('chats')});
 actions.digest=()=>{
  const unread=Object.keys(S.chats).reduce((n,k)=>n+ctx.unreadFor(k),0);
  const fresh=allPosts().filter(p=>p.u!=='me'&&Date.now()-p.time<86400000);
  let friends=Object.keys(S.users).filter(k=>!S.following.includes(k)&&!S.blocked.includes(k)).map(k=>[k,fresh.filter(p=>p.u===k).reduce((n,p)=>n+ctx.intBoost(p),0)]).sort((a,b)=>b[1]-a[1]);
  sheet('Мой день',`<div class="ev-grid">${tile('notifications','bell',S.notifs.filter(n=>n.n).length+' новых','Уведомления')+tile('inbox','chat',unread+' непрочитанных','Сообщения')}</div><h3>За последние сутки</h3>${items(fresh.slice(0,6),'Новых публикаций нет')}<h3>Рекомендуемые авторы</h3>${friends.slice(0,6).map(([id,n])=>person(id,n?'Совпадение по интересам':'')).join('')||note('Вы уже подписаны на всех доступных авторов.')}`);
 };
 const categories={jobs:'Работа',events:'События',market:'Маркет'};
 for(const [type,title] of Object.entries(categories))actions[type]=()=>{
  const posts=allPosts().filter(p=>p.category===type&&!p.excl&&!p.aud).sort((a,b)=>b.time-a.time);
  const shop=type==='market'?Object.keys(S.users).concat('me').filter(k=>!S.blocked.includes(k)&&U(k).shop?.length).map(k=>line('store','bag',U(k).name,U(k).shop.length+' предложений',k)).join(''):'';
  sheet(title,`<div class="f3-profile"><button data-f3="orders">Заявки</button><button data-f3="products">Материалы</button></div>${main('listing',type==='jobs'?'Разместить вакансию':type==='events'?'Добавить событие':'Разместить объявление',type)}${type==='events'?line('map','map','Карта мест','События и посты с геометками'):''}<input id="ev-search" placeholder="Поиск по заголовку или городу">${shop}<div id="ev-items" class="ev-panel">${items(posts,'Разместите первое объявление')}</div>`);
  $('#ev-search').oninput=e=>$('#ev-items').innerHTML=items(posts.filter(p=>(p.text+' '+(p.loc||'')).toLowerCase().includes(e.target.value.toLowerCase())));
 };
 actions.store=id=>go('profile',{prof:id,ptab:'shop'});
 actions.listing=k=>ctx.listing(k);
 actions.games=()=>{
  let a=['🌙','🪐','💎','☀️','⚡','🍀','🎧','🚀'];a=a.concat(a);
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  sheet('Найди пары',`<p id="ev-score">Откройте две одинаковые карточки. Рекорд · ${Number(S.record)||'—'}</p><div class="ev-game">${a.map((_,i)=>`<button aria-label="Карточка ${i+1}">?</button>`).join('')}</div>${action('games','Заново')}`);
  let first=-1,turns=0,pairs=0,wait=false;const cells=[...document.querySelectorAll('.ev-game button')];
  cells.forEach((b,i)=>b.onclick=()=>{if(wait||b.disabled||i===first)return;b.textContent=a[i];if(first===-1){first=i;return}
   turns++;let j=first;first=-1;if(a[i]===a[j]){cells[j].disabled=b.disabled=true;pairs++}else{wait=true;setTimeout(()=>{cells[j].textContent=b.textContent='?';wait=false},650)}
   if(pairs===8){S.record=Math.min(S.record||Infinity,turns);save()}
   $('#ev-score').textContent=(pairs===8?'Победа! ':'')+'Пары · '+pairs+'/8   Ходы · '+turns+'   Рекорд · '+(S.record||'—')
  });
 };
 actions.passport=(id='me')=>{
  id=id||'me';const u=U(id),url=location.origin+'/?u='+encodeURIComponent(u.handle);
  const n=[...S.posts,...S.reels].filter(p=>p.u===id&&vis(p)).length;
  sheet('Nuo Passport',`<div class="ev-hero"><small>NUO  /  PASSPORT</small>${av(id,66)}<h2>${esc(u.name)}</h2><p>@${esc(u.handle)} · Уровень ${1+Math.floor(Math.sqrt(n))}</p></div><div id="ev-qr"></div>${note('Откройте профиль, отсканировав код. Уровень зависит от числа доступных публикаций.') }${main('share','Поделиться профилем',id)}`);
  const qr=window.qrcode(0,'M');qr.addData(url);qr.make();$('#ev-qr').innerHTML=qr.createSvgTag(5,20);
 };
 actions.share=async id=>{const url=location.origin+'/?u='+encodeURIComponent(U(id).handle);if(navigator.share)await navigator.share({url,title:'Nuo'});else{await navigator.clipboard.writeText(url);toast('Ссылка скопирована')}};
 actions.history=()=>{
  const seen=(S.watch||[]).map(findP).filter(p=>p&&vis(p));const old=S.posts.filter(p=>p.u==='me'&&Date.now()-p.time>86400000).sort((a,b)=>a.time-b.time);
  sheet('История',`<h3>Недавние рилсы</h3>${items(seen)}${seen.length?action('clear','Очистить историю'):''}<h3>Воспоминания</h3>${items(old.slice(0,6))}<h3>Мои ауры</h3>${S.auraArch.map((a,i)=>line('archive','circle',String(a.t||'Фото').slice(0,44),when(a.time),i)).join('')||note('Архив пока пуст')}`)
 };
 actions.clear=()=>{S.watch=[];save();actions.history()};
 actions.archive=i=>ctx.archive(S.auraArch[i]);
 actions.music=()=>{
  const songs=new Map();S.reels.filter(vis).forEach(r=>{if(!songs.has(r.music))songs.set(r.music,[]);songs.get(r.music).push(r)});
  sheet('Музыка',`<h3>Коллекция Nuo</h3>${MUS.map(([name],i)=>line('song','play',name,'Слушать',i)).join('')}${action('silence','Остановить')}<h3>Популярные звуки</h3>${[...songs].sort((a,b)=>b[1].length-a[1].length).map(([title,list])=>line('sound','music',title,list.length+' рилсов',list[0].id)).join('')||note('Пока нет рилсов')}`)
 };
 actions.song=i=>{stopMus();playMus(Number(i));notify('♫  '+MUS[i][0]+'   ·   Остановить',stopMus,30000);if($('#ev-head'))stopPage=actions.silence};
 actions.silence=()=>{stopMus();island.hidden=true};
 actions.sound=id=>sheet('Рилсы со звуком',items(S.reels.filter(p=>vis(p)&&p.music===findP(id)?.music)),'music');

 async function paid(op,args,done){
  await rpc(op,args);await sync();save();closeSh();if(V.v!=='chat')render(1);toast(done);
 }
 actions.wallet=async()=>{
  const mark=uiId;await sync();const history=await rpc('history');if(mark!==uiId)return;
  sheet('Кошелёк',`<div class="ev-hero"><small>NUO  /  ИСКРЫ</small><h2>${cash()} ✦</h2><p>Внутренние баллы. Без обмена на деньги и вывода.</p>${state.claimed?'<p>Бонус дня получен</p>':main('claim','Получить 10 ✦ сегодня')}</div>
  <h3>Premium</h3>${note(premium()?'До '+when(Date.parse(state.premium)):'Переливающаяся обложка и история до 300 рилсов вместо 60. Без автопродления.')}
  ${action('premium',premium()?'Продлить на 30 дней · 100 ✦':'Подключить на 30 дней · 100 ✦')}
  ${state.frames?.includes(user())?note('Рамка «Орбита» куплена'):action('frame','Купить рамку «Орбита» · 20 ✦')}
  ${line('campaign','mega','Продвижение')}<h3>Подписки на авторов</h3>${S.subs.map(k=>person(k,'До '+when(Date.parse(state.subs[k])))).join('')||note('Нет активных подписок')}
  <h3>Операции</h3>${history.map(r=>`<div class="ev-link"><span>${esc(r.kind)} ${S.users[r.peer]?'· @'+esc(U(r.peer).handle):''}<small>${when(Date.parse(r.created))}</small></span>${r.amount>0?'+':''}${Number(r.amount)} ✦</div>`).join('')||note('Пока нет операций')}`);
 };
 actions.claim=async()=>{await paid('claim',{},'Начислено 10 искр');await actions.wallet()};
 for(const [op,cost] of [['premium',100],['frame',20]])actions[op]=async()=>{if(confirm('Списать '+cost+' искр?'))await paid(op,{},'Готово')};
 actions.campaign=()=>sheet('Продвижение',note('Поднимает открытую публикацию в рекомендациях на выбранный срок. Показы и реакции не гарантированы.')+allPosts().filter(p=>p.u==='me'&&!p.excl&&!p.aud).map(p=>`<div class="ev-panel">${esc(p.text||'Фото')}${promoted(p.id)?note('До '+when(Date.parse(state.promos[p.id]))):`<button class="btn" data-a="promo" data-id="${esc(p.id)}">Выбрать срок</button>`}</div>`).join(''));
 function promoted(id){return Date.parse(state.promos?.[id])>Date.now()}
 actions.gift=async(id,t)=>{if(confirm(`Отправить ${t.dataset.n} ✦ для @${U(id).handle}?`))await paid('gift',{id,n:+t.dataset.n},'Подарок начислен')};
 actions.subscribe=async id=>{if(confirm('Оформить доступ на 30 дней за 30 ✦ без автопродления?')){await paid('subscribe',{id},'Подписка активна');await refresh(true)}};
 actions.promote=async(id,t)=>{if(confirm(`Списать ${t.dataset.n} ✦ за продвижение?`))await paid('promote',{id,n:+t.dataset.n},'Продвижение активно')};
 actions.request=()=>paid('request',{},'Заявка зарегистрирована');
 actions.nearby=async()=>{
  const mark=uiId,people=await rpc('nearby');if(mark!==uiId)return;const me=people.find(p=>p.id===user());
  sheet('Знакомства · 18+',note('Участие добровольное. Только анкеты с таким же городом. Возраст подтверждают сами участники. Не указывайте адрес или телефон.')+
   (me?`<div class="ev-panel"><b>${esc(me.district)}</b>${esc(me.intro)}${action('leaveDating','Убрать анкету и симпатии')}</div>${people.filter(p=>p!==me&&!S.blocked.includes(p.id)).map(p=>`<div class="ev-panel">${person(p.id,p.mutual?'Взаимная симпатия':p.district)}${esc(p.intro)}${action('match',p.liked?'Убрать симпатию':'Нравится',p.id)}${p.mutual?line('dm','chat','Написать','',p.id):''}</div>`).join('')||note('Пока нет других анкет в этом городе.')}`:`<label>Город<input id="ev-city" maxlength="60" placeholder="Ташкент"></label><label>О себе<textarea id="ev-intro" maxlength="180"></textarea></label>${checkbox('ev-adult','Мне уже исполнилось 18 лет. Согласен показывать анкету участникам в моём городе.') }${main('joinDating','Опубликовать анкету')}`));
 };
 actions.joinDating=async()=>{await rpc('optin',{on:true,text:$('#ev-city').value,intro:$('#ev-intro').value,adult:$('#ev-adult').checked});await actions.nearby()};
 actions.leaveDating=async()=>{if(confirm('Удалить анкету и все симпатии?')){await rpc('optin',{on:false});await actions.nearby()}};
 actions.match=async(id,t)=>{await rpc('match',{id,on:t.textContent==='Нравится'});await actions.nearby()};
 actions.dm=id=>native('openchat',{u:id});
 actions.caps=async()=>{
  const mark=uiId,rows=await room('capsules');if(mark!==uiId)return;
  sheet('Капсулы',main('newcaps','Написать в будущее')+rows.map(r=>`<div class="ev-panel"><b>${r.sender===user()?'Для @'+esc(U(key(r.recipient)).handle):'От @'+esc(U(key(r.sender)).handle)}</b><small>${when(Date.parse(r.opens))}</small>${esc(r.body||'Откроется в указанный срок')}${r.sender===user()&&Date.parse(r.opens)>Date.now()?action('cancelcaps','Отменить',r.id):''}</div>`).join('')+note('До срока письмо видит только отправитель. Открывайте этот раздел для чтения новых писем.'));
 };
 actions.newcaps=id=>{
  sheet('Письмо в будущее',`<label>Получатель<select id="ev-to">${['me',...Object.keys(S.users).filter(k=>!S.blocked.includes(k))].map(k=>`<option value="${who(k)}" ${k===id?'selected':''}>${k==='me'?'Себе':'@'+esc(U(k).handle)}</option>`).join('')}</select></label><label>Когда открыть<input id="ev-time" type="datetime-local"></label><textarea rows="5" id="ev-letter" maxlength="2000" placeholder="Ваше письмо"></textarea>${main('sendcaps','Запечатать')}`,'caps')
 };
 actions.sendcaps=async()=>{const t=Date.parse($('#ev-time').value);if(!(t>Date.now())||!$('#ev-letter').value.trim())throw Error('Укажите будущее время и текст');await room('send',{host:$('#ev-to').value,opens:new Date(t).toISOString(),text:$('#ev-letter').value});await actions.caps()};
 actions.cancelcaps=async id=>{if(confirm('Отменить письмо?')){await room('cancel',{clip:id});await actions.caps()}};
 actions.report=(id,b)=>{
  sheet('Жалоба',`<p>Модерация получит ссылку и ваше объяснение.</p><textarea id="ev-reason" maxlength="300" placeholder="Что произошло?"></textarea>${main('submitReport','Отправить',id)}`,'');
  $('#ev-reason').dataset.type=b.dataset.type||'post';
 };
 actions.submitReport=async id=>{
  const el=$('#ev-reason'),reason=el.value.trim();if(!reason||!idOK(id))throw Error('Укажите причину жалобы');
  const field=({post:'post_id',user:'target_user',comment:'comment_id'})[el.dataset.type];if(!field)throw Error('Нет объекта жалобы');
  await q(db().from('reports').insert({reporter:user(),[field]:id,reason}));closeSh();toast('Жалоба зарегистрирована');
 };
 const adminLabels={verify:'Верификация',ban:'Блокировка',moderator:'Роль модератора',grant:'Искры',pro:'Premium',stop:'Снятие продвижения',approve:'Одобрено',hide:'Скрыто',configure:'Конфигурация'};
 actions.panel=async()=>{
  const mark=uiId,begin=performance.now();await sync();if(!state.moderator)throw Error('Нет доступа');
  const reports=await rpc('moderation');
  const queue=`<h3>Открытые жалобы · ${reports.length}</h3>${reports.map(r=>`<div class="ev-panel"><small>${when(Date.parse(r.created_at))}</small><b>${esc(r.reason)}</b>${r.target_user?person(r.target_user):esc(r.content||'Вложение')}<div class="ev-row">${action('approve','Одобрить и закрыть',r.id)}${!r.target_user?action('hide','Скрыть',r.id):''}</div></div>`).join('')||note('Очередь пуста')}`;
  if(uiId!==mark)return;if(!state.owner)return sheet('Модерация',queue);
  const [admin,stats]=await Promise.all([rpc('panel'),q(db().rpc('admin_stats'))]);if(mark!==uiId)return;
  const cfg=state.config;
  sheet('Панель владельца',`<div class="ev-hero"><small>SUPABASE  /  ${Math.round(performance.now()-begin)} МС · ${esc(new Date(admin.server).toLocaleTimeString())}</small><h2>${Number(stats.users)} аккаунтов</h2><p>В сети · ${state.online?.length||0}   /   За сутки +${Number(stats.users_today||0)}</p></div>
   ${action('panel','Обновить данные')}<div class="ev-grid">${Object.entries({posts:'Посты',reels:'Рилсы',messages:'Сообщения',active_24h:'Активные за сутки'}).map(([k,t])=>`<div class="ev-panel"><small>${t}</small><b>${Number(stats[k]||0)}</b></div>`).join('')}</div>
   <h3>Настройки сети</h3><div class="ev-panel"><label>Объявление в ленте<textarea id="ev-news" maxlength="280">${esc(state.announcement)}</textarea></label>
   ${checkbox('ev-maintenance','Экран техработ для пользователей',cfg.maintenance)+checkbox('ev-mod','Автомодерация',admin.mod_on)+checkbox('ev-labs','Экспериментальные разделы',cfg.labs)}
   <label>Стандартный акцент<input id="ev-accent" type="color" value="${esc(cfg.accent||'#0095f6')}"></label>${main('configure','Сохранить настройки')}</div>
   <h3>Заявки на верификацию</h3>${(admin.requests||[]).map(k=>line('verify','check','Подтвердить @'+U(key(k)).handle,'',k)).join('')||note('Новых заявок нет')}
   ${queue}<h3>Аккаунты</h3><input id="ev-users" type="search" placeholder="Имя или ник"><div id="ev-list" class="ev-panel"></div>
   <h3>Активные продвижения</h3>${(admin.promos||[]).map(k=>line('stop','mega','Остановить',findP(k)?.text||k,k)).join('')||note('Нет кампаний')}
   <h3>Журнал действий</h3>${(admin.audit||[]).map(a=>`<div class="ev-panel"><b>${esc(adminLabels[a.action]||a.action)}</b>${note(when(Date.parse(a.created))+' · @'+U(key(a.actor)).handle+' · '+(a.target||''))}${note(a.detail)}</div>`).join('')||note('Нет действий')}${line('demo','chart','Тестовые счётчики','Локальная симуляция')}`);
  const input=$('#ev-users'),list=$('#ev-list');let seq=0;
  input.oninput=async()=>{
   const n=++seq;try{const users=await q(db().rpc('admin_users',{q:input.value.trim()}));if(seq!==n)return;
    list.innerHTML=users.map(u=>{
     const toggle=(act,on,a,b)=>action('manage',on?b:a,act+'|'+u.id+'|'+Number(!on));
     return `<details><summary class="ev-link">@${esc(u.handle)} · ${esc(u.name)} ${ic('chevd',18)}</summary><div class="ev-row">${toggle('verify',u.verified,'Выдать галочку','Снять галочку')}${toggle('pro',admin.premium?.includes(u.id),'Premium на месяц','Снять Premium')}${action('grant','± Искры',u.id)}${u.id===user()?'':toggle('ban',u.banned,'Заблокировать','Разблокировать')+toggle('moderator',admin.mods?.includes(u.id),'Назначить модератором','Снять модератора')}</div></details>`
    }).join('')||'Никого не найдено'
   }catch(e){list.textContent=e.message}
  };input.oninput();
 };
 actions.demo=()=>{let n=0;sheet('Симуляция',note('Локальный счётчик, без изменения данных сети.')+'<button class="btn" id="ev-demo">0 · Добавить 1000</button>','panel');$('#ev-demo').onclick=e=>e.target.textContent=(n+=1000)+' · Добавить 1000'};
 async function manage(op,args){if(!confirm('Подтвердить действие «'+adminLabels[op]+'»?'))return;await rpc(op,args);await actions.panel()}
 actions.configure=()=>manage('configure',{on:$('#ev-maintenance').checked,mod:$('#ev-mod').checked,labs:$('#ev-labs').checked,text:$('#ev-news').value,accent:$('#ev-accent').value});
 actions.grant=id=>{const n=Number(prompt('Изменение баланса от −10000 до 10000'));if(n&&Number.isInteger(n))return manage('grant',{id,n})};
 actions.manage=s=>{const [op,id,val]=s.split('|');return manage(op,{id,on:val==='1'})};
 for(const op of ['approve','hide','verify','stop'])actions[op]=id=>manage(op,{id,on:true});

 const localKey=()=> 'nuo.privacy.'+user();
 const lockInfo=()=>{try{return JSON.parse(localStorage.getItem(localKey()))||{}}catch{return {}}};
 async function derive(pin,salt){
  const encode=s=>new TextEncoder().encode(s);
  const material=await crypto.subtle.importKey('raw',encode(pin),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:encode(salt)},material,256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
 }
 function guard(title,inner){
  $('#ev-guard')?.remove();document.body.insertAdjacentHTML('beforeend',`<div id="ev-guard"><div class="ev"><h2>${esc(title)}</h2>${inner}<p id="ev-error" role="alert"></p>${action('exit','Выйти из аккаунта')}</div></div>`)
 }
 actions.exit=async()=>{if(!confirm('Завершить сеанс на этом устройстве?'))return;await db().auth.signOut({scope:'local'});location.reload()};
 const codeField='<input id="ev-code" placeholder="6 цифр" inputmode="numeric" maxlength="6" autocomplete="one-time-code">';
 const auth=async promise=>{const {data,error}=await promise;if(error)throw error;return data};
 const mfa=()=>db().auth.mfa;
 async function challenge(factor){
  const code=$('#ev-code').value.trim();if(!/^\d{6}$/.test(code))throw Error('Введите 6 цифр');
  await auth(mfa().challengeAndVerify({factorId:factor,code}));
 }
 function locked(){
  const info=lockInfo();if(!info.hash)return;
  guard('Разблокировать Nuo',codeField.replace('input id','input type="password" id')+main('unlock','Ввести PIN')+(info.credential?action('bio','Разблокировать устройством'):''));
  return new Promise(resolve=>{
   let failures=0;
   const done=()=>{$('#ev-guard')?.remove();resolve()};
   actions.unlock=async()=>{
    if(await derive($('#ev-code').value,info.salt)===info.hash)return done();
    $('#ev-error').textContent='Неверный PIN';await new Promise(r=>setTimeout(r,Math.min(10000,500*++failures)))
   };
   actions.bio=async()=>{
    const cred=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{id:new Uint8Array(info.credential),type:'public-key'}],userVerification:'required',timeout:60000}});
    if(cred&&cred.id===info.id)done();
   }
  })
 }
 async function gate(){
  const level=await auth(mfa().getAuthenticatorAssuranceLevel());
  if(level.nextLevel==='aal2'&&level.currentLevel!=='aal2'){
   const list=await auth(mfa().listFactors());
   if(!list.totp[0])throw Error('Нет доступного аутентификатора');
   guard('Двухэтапный вход',note('Введите код из приложения-аутентификатора.')+codeField+main('verifyLogin','Продолжить'));
   await new Promise(resolve=>actions.verifyLogin=async()=>{try{await challenge(list.totp[0].id);$('#ev-guard').remove();resolve()}catch{$('#ev-error').textContent='Код не подошёл. Проверьте время на телефоне и повторите.'}});
  }
  await locked();
 }
 actions.security=async()=>{
  const mark=uiId,[f,sessions]=await Promise.all([auth(mfa().listFactors()),rpc('sessions')]);if(mark!==uiId)return;
  const pin=lockInfo();
  sheet('Защита и устройства',`<h3>Двухэтапный вход</h3>${f.totp.length?f.totp.map(t=>action('unmfa','Отключить аутентификатор',t.id)).join(''):main('enroll','Подключить приложение-аутентификатор')}
  <h3>Шторка приватности</h3>${note('Локальная блокировка экрана при открытии и после минуты в фоне. Не шифрует данные браузера.')}
  ${pin.hash?action('unpin','Убрать блокировку')+(pin.credential?note('Вход устройством подключён'):window.PublicKeyCredential?action('setbio','Включить вход устройством'):''):`<input type="password" inputmode="numeric" id="ev-newpin" maxlength="6" placeholder="Новый PIN · 6 цифр"><input type="password" inputmode="numeric" id="ev-repeat" maxlength="6" placeholder="Повторите PIN">${action('setpin','Сохранить PIN')}`}
  <h3>Сеансы</h3>${sessions.map(s=>`<div class="ev-panel"><b>${s.current?'Это устройство':'Другой сеанс'} · ${when(Date.parse(s.time))}</b>${note(s.agent||'Неизвестный браузер')}</div>`).join('')}
  <button class="btn ghost" data-a="securityothers">Выйти на других устройствах</button>`,'settings')
 };
 actions.enroll=async()=>{
  const m=await auth(mfa().enroll({factorType:'totp',friendlyName:'Nuo '+Date.now(),issuer:'Nuo'}));
  const src=m.totp.qr_code;
  sheet('Подключить 2FA',note('Добавьте ключ в аутентификатор и сохраните его в надёжном месте. При потере доступа понадобится восстановление.')+
   (src.startsWith('data:image/')?`<img src="${esc(src)}" width="215" style="align-self:center;background:white" alt="Код настройки">`:'')+
   `<code>${esc(m.totp.secret)}</code>`+codeField+main('enable','Подтвердить',m.id),'security');
 };
 actions.enable=async id=>{await challenge(id);toast('Второй фактор включён');await actions.security()};
 actions.unmfa=async id=>{if(confirm('Отключить второй фактор?')){await auth(mfa().unenroll({factorId:id}));await actions.security()}};
 actions.setpin=async()=>{
  const pin=$('#ev-newpin').value,salt=crypto.randomUUID();if(!/^\d{6}$/.test(pin)||pin!==$('#ev-repeat').value)throw Error('Проверьте PIN и повтор');
  localStorage.setItem(localKey(),JSON.stringify({salt,hash:await derive(pin,salt)}));await actions.security()
 };
 actions.unpin=async()=>{const pin=prompt('Введите текущий PIN');const l=lockInfo();if(pin&&await derive(pin,l.salt)===l.hash){localStorage.removeItem(localKey());await actions.security()}else toast('Неверный PIN')};
 actions.setbio=async()=>{
  const credential=await navigator.credentials.create({publicKey:{rp:{name:'Nuo'},challenge:crypto.getRandomValues(new Uint8Array(32)),user:{id:new TextEncoder().encode(user()),name:S.me.handle,displayName:S.me.name},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},timeout:60000}});
  localStorage.setItem(localKey(),JSON.stringify({...lockInfo(),credential:[...new Uint8Array(credential.rawId)],id:credential.id}));await actions.security()
 };
 const slot=()=>localStorage.getItem('nuo.slot')||'0';
 const slots=()=>{try{return JSON.parse(localStorage.getItem('nuo.slots'))||{}}catch{return {}}};
 function remember(){const all=slots();all[slot()]=S.me.handle;localStorage.setItem('nuo.slots',JSON.stringify(all))}
 actions.accounts=()=>sheet('Аккаунты',note('Сеансы хранятся отдельно на этом устройстве. Переключайтесь только на личном телефоне.')+Object.entries(slots()).map(([k,n])=>line('switch',k===slot()?'check':'user','@'+n,k===slot()?'Активный':'',k)).join('')+main('adduser','Добавить аккаунт')+'<button class="btn ghost" data-a="logout">Выйти из текущего</button>','settings');
 actions.adduser=()=>actions.switch(crypto.randomUUID());
 actions.switch=id=>{if(id===slot())return;if(id!=='0'&&!idOK(id))return;localStorage.setItem('nuo.slot',id);location.replace(location.origin+'/')};
 function authSlots(){const all=Object.keys(slots()).filter(k=>k!==slot());return all.length?action('switch','Вернуться к @'+esc(slots()[all[0]]),all[0]):''}
 function forget(){const all=slots();delete all[slot()];localStorage.setItem('nuo.slots',JSON.stringify(all));localStorage.removeItem(localKey())}
 let away=0,started=false;
 async function presence(){if(started&&navigator.onLine)await rpc('presence',{on:!!S.settings.online&&!document.hidden}).catch(()=>{})}
 function ready(){
  started=true;remember();presence();
  if(state.owner)fetch('/api/edis',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(c=>cloudAvailable=c.enabled===true).catch(()=>{});
  setInterval(async()=>{if(document.hidden||!navigator.onLine)return;await presence();await sync().catch(()=>{})},55000);
 }
 document.addEventListener('visibilitychange',async()=>{
  if(!started)return;
  if(document.hidden){away=Date.now();return}
  if(away&&Date.now()-away>60000&&!$('#ev-guard'))await locked();
  away=0;presence()
 });
 window.addEventListener('offline',()=>notify('Нет сети · черновики доступны',actions.studio,7500));
 window.addEventListener('online',()=>{if(started){presence();refresh();notify('Снова в сети')}});
 function profileHeader(id){
  const u=U(id);return `<div class="ev-cover ${id==='me'&&premium()?'ev-premium':''}" style="--h:${Number(u.h)||220}">${safe(u.cover)?`<img alt="" src="${safe(u.cover)}">`:''}</div>`
 }
 function profileTools(id){
  const u=U(id);return `${u.status?`<div class="ev-accent">${esc(u.status)}</div>`:''}<div class="ev-row" style="justify-content:center;margin:10px auto">${action('passport',ic('grid',16)+' Паспорт',id,'ev-chip')}${MUS[u.song]?action('song',ic('music',16)+esc(MUS[u.song][0]),u.song,'ev-chip'):''}${id==='me'?action('hub',ic('spark',16)+' Universe','','ev-chip'):''}</div>`
 }
 function songOptions(i){return '<option value="">Без музыки</option>'+MUS.map(([n],j)=>`<option value="${j}" ${i===j?'selected':''}>${esc(n)}</option>`).join('')}
 function profileForm(u){return `<div class="ev-form"><label>Статус<input id="ev-status" maxlength="64" value="${esc(u.status)}"></label><label>Музыка профиля<select id="ev-song">${songOptions(u.song)}</select></label><label>Обложка<input id="ev-coverfile" type="file" accept="image/*"></label>${checkbox('ev-remove','Убрать обложку')}</div>`}
 async function readProfile(u){
  const f=$('#ev-coverfile').files[0],song=$('#ev-song').value;u.status=$('#ev-status').value.trim();u.song=song===''?null:Number(song);
  if($('#ev-remove').checked)u.cover=null;else if(f)u.cover=await ctx.upl(f)
 }
 actions.storyViewers=async id=>{
  const data=await rpc('story',{id});const list=data.viewers||[];sheet('Просмотры · '+list.length,list.map(id=>person(id)).join('')||note('Пока нет просмотров'),'')
 };
 async function story(a,mine,vote){
  if(!a?.sid)return;
  const data=await rpc('story',{id:a.sid,on:!mine&&!!S.settings.online,text:vote});
  if(a.poll){a.poll={...data,voted:mine?'owner':data.voted};ctx.redrawPoll(a)}
 }
 actions.voteStory=async(id,t)=>story(S.auras[id],id==='me',t.dataset.k);
 actions.pinmsg=(id,t)=>{
  const menu=t.closest('.rxb'),msg=ctx.menuMessage(menu);if(!msg||msg.exp||msg.pending)return;
  if(S.messagePins[V.chat]===msg.id)delete S.messagePins[V.chat];else S.messagePins[V.chat]=msg.id;
  save();render(1)
 };
 function pinLine(){
  const m=(S.chats[V.chat]||[]).find(x=>x.id===S.messagePins[V.chat]&&!x.deleted&&!x.exp);
  return m?`<button data-a="jumpmsg" id="ev-pin" data-mid="${esc(m.id)}">${ic('pin',16)}<span>${esc((m.t||'Вложение').slice(0,80))}</span></button>`:''
 }
 function rememberReel(id){if(!id||!user()||S.watch[0]===id)return;S.watch=[id,...S.watch.filter(k=>k!==id)].slice(0,premium()?300:60);save()}
 function observe(){
  pageObserver?.disconnect();watchObserver?.disconnect();
  if(V.v==='feed'&&$('#ev-next')){
   pageObserver=new IntersectionObserver(es=>{if(es[0].isIntersecting&&!S.settings.dataSaver){pageObserver.disconnect();run('next')}},{rootMargin:'380px'});
   pageObserver.observe($('#ev-next'))
  }
  if(V.v!=='reels')return;
  watchObserver=new IntersectionObserver(es=>es.forEach(e=>{if(e.intersectionRatio>=.65)rememberReel(e.target.dataset.id)}),{threshold:.65});
  document.querySelectorAll('#rl .reel').forEach(el=>{
   watchObserver.observe(el);
   const hit=el.querySelector('[data-a=dbl]'),v=el.querySelector('video'),p=findP(el.dataset.id);if(!v||!hit)return;
   let delay,wasPlaying=false,x,y;
   const finish=()=>{clearTimeout(delay);if(wasPlaying){wasPlaying=false;if(v.dataset.active)v.play().catch(()=>{})}};
   hit.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;delay=setTimeout(()=>{if(!v.paused){wasPlaying=true;v.pause();hit.dataset.held='1'}},320)});
   hit.addEventListener('pointermove',e=>{if(Math.abs(x-e.clientX)+Math.abs(y-e.clientY)>14)finish()});
   for(const ev of ['pointerup','pointercancel','pointerleave'])hit.addEventListener(ev,finish);
   hit.addEventListener('pointerdown',()=>delete hit.dataset.held);
   hit.addEventListener('click',e=>{if(hit.dataset.held){e.stopPropagation();delete hit.dataset.held}},true);
   const ed=p?.cut||{};
   if(Array.isArray(ed.cues)&&ed.cues.length){
    const line=document.createElement('div');line.className='ev-subs';el.append(line);
    v.addEventListener('timeupdate',()=>{const active=ed.cues.slice(0,100).find(c=>Array.isArray(c)&&v.currentTime>=c[0]&&v.currentTime<c[1]);line.textContent=active?.[2]||ed.caption||''})
   }v.addEventListener('loadedmetadata',()=>{if(ed.start>0&&ed.start<v.duration)v.currentTime=Number(ed.start)});
   v.addEventListener('timeupdate',()=>{if(v.duration&&Number(ed.start)<v.duration&&(v.currentTime<Number(ed.start)-.25||Number(ed.end)>Number(ed.start)&&v.currentTime>=Number(ed.end)))v.currentTime=Number(ed.start)||0});
  })
 }
 function nextButton(){return ctx.hasMore()?'<button id="ev-next" data-ev="next">Загрузить ещё</button>':''}
 actions.next=async()=>{if(!ctx.hasMore())return;await ctx.older();if(V.v==='feed')render(1)};
 function ribbon(){return state.announcement?`<aside class="ev-ribbon">${ic('mega',19)}<span>${esc(state.announcement)}</span></aside>`:''}


 // Short, peer-to-peer broadcasts and host-controlled shared playback.
 let stage=null;
 actions.rooms=async()=>{
  const mark=uiId;await sync();if(mark!==uiId)return;
  sheet('В эфире',main('live','Начать прямой эфир')+note('Ведущий передаёт видео напрямую максимум четырём зрителям. В Together можно синхронно смотреть открытые рилсы.')+rooms.map(r=>line('watch','video',U(key(r.host)).name,r.clip?'Together':'Прямой эфир',r.host)).join('')+'<h3>Смотреть вместе</h3>'+S.reels.filter(p=>vis(p)&&p.vid&&!U(p.u).priv).map(p=>line('together','play',p.text||p.music,'@'+U(p.u).handle,p.id)).join('')+action('rooms','Обновить список'))
 };
 async function shutdown(){
  const st=stage;if(!st)return;
  stage=null;clearInterval(st.tick);st.stream?.getTracks().forEach(t=>t.stop());st.peers.forEach(p=>p.close());$('#ev-stage')?.remove();
  if(st.token)await room('leave',{host:st.host,token:st.token}).catch(()=>{});
 }
 window.addEventListener('pagehide',shutdown);
 async function sdp(pc,desc){
  await pc.setLocalDescription(desc);
  if(pc.iceGatheringState!=='complete')await new Promise(res=>{const t=setTimeout(res,3500);pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res()}}});
  return pc.localDescription.sdp
 }
 async function startStage(host,clip,token){
  if(stage)return;
  const own=!host,st=stage={host:host||user(),token,own,peers:new Map(),clip};
  const send=(op,data)=>room(op,{host:st.host,token:st.token,...data});
  const peer=id=>{const pc=new RTCPeerConnection({iceServers:st.ice});st.peers.set(id,pc);return pc};
  const post=clip&&findP(clip);
  closeSh();document.querySelectorAll('video,audio').forEach(v=>v.pause());
  document.body.insertAdjacentHTML('beforeend',`<section id="ev-stage"><div class="ev-row"><b>${clip?'Together':'LIVE'} · <span id="ev-count">…</span></b>${action('endstage',own?'Завершить':'Выйти','','')}</div><video playsinline autoplay ${own&&!clip?'muted':''} ${clip&&own?'controls':''}></video><div class="ev-row"><small id="ev-state">Подключаемся…</small><button id="ev-start">▶ Включить</button></div><div id="ev-chat"></div><form id="ev-liveform" class="ev-row"><input placeholder="Комментарий" maxlength="160" required><button>Отправить</button></form></section>`);
  const video=$('#ev-stage video'),status=$('#ev-state'),form=$('#ev-liveform'),chat=$('#ev-chat');
  $('#ev-start').onclick=()=>{video.muted=own&&!clip;video.play().catch(()=>status.textContent='Поток ещё не готов')};
  form.onsubmit=async e=>{e.preventDefault();const input=form.querySelector('input');if(input.value.trim())try{await send('chat',{text:input.value});input.value=''}catch(err){status.textContent=err.message}};
  try{
   if(clip){
    if(!post?.vid||!vis(post)||!/^https:\/\//.test(post.vid))throw Error('Рилс недоступен');
    video.src=post.vid;
    if(!own)video.autoplay=false;
   }else{
    if(own){st.stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},facingMode:'user'},audio:true});if(stage!==st){st.stream.getTracks().forEach(t=>t.stop());return}video.srcObject=st.stream}
    st.ice=[{urls:'stun:stun.l.google.com:19302'},...await nuoWarmTurn()]
   }
   if(stage!==st)return;
   if(own){
    st.token=await room('start',{clip});
    if(stage!==st){await send('leave');return}
    status.textContent='Комната открыта';
    if(clip){const share=()=>{if(stage===st)send('sync',{pos:video.currentTime,playing:!video.paused}).catch(()=>{})};video.onplay=video.onpause=video.onseeked=share;share()}
   }else if(clip)await send('join');
   else{
    const pc=peer(host);pc.addTransceiver('audio',{direction:'recvonly'});pc.addTransceiver('video',{direction:'recvonly'});
    pc.ontrack=e=>{video.srcObject=e.streams[0];status.textContent='В эфире';video.play().catch(()=>status.textContent='Нажмите «Включить»')};
    const offer=await sdp(pc,await pc.createOffer());if(stage!==st)return;
    await send('join',{text:offer});
   }
   async function poll(){
    if(st.busy||stage!==st)return;st.busy=true;
    try{
     const r=await send('poll');if(stage!==st)return;
     $('#ev-count').textContent=r.count+' зр.';
     const html=(r.chat||[]).map(m=>`<div><b>${esc(U(key(m.from)).name)}</b> ${esc(m.text)}</div>`).join('');
     if(html!==chat.innerHTML){chat.innerHTML=html;chat.scrollTop=chat.scrollHeight}
     if(clip&&!own){
      if(video.readyState&&Math.abs(video.currentTime-r.pos)>1.4)video.currentTime=r.pos;
      status.textContent=r.playing?'Вместе с ведущим':'Пауза ведущего';
      if(!r.playing)video.pause();else if(video.paused)video.play().catch(()=>status.textContent='Нажмите «Включить»')
     }else if(!clip&&own){
      const peers=r.peers||[];
      for(const [id,pc] of st.peers)if(!peers.some(p=>p.id===id)){pc.close();st.peers.delete(id)}
      for(const p of peers)if(p.offer){
       const old=st.peers.get(p.id);if(old?.submitted===p.offer)continue;old?.close();
       const pc=peer(p.id);pc.submitted=p.offer;
       try{await pc.setRemoteDescription({type:'offer',sdp:p.offer});st.stream.getTracks().forEach(t=>pc.addTrack(t,st.stream));
        const answer=await sdp(pc,await pc.createAnswer());if(stage!==st)return;
        await send('answer',{viewer:p.id,text:answer})
       }catch{pc.close();status.textContent='Ошибка подключения зрителя'}
      }
     }else if(!clip&&r.answer){const pc=st.peers.get(host);if(!pc.remoteDescription)await pc.setRemoteDescription({type:'answer',sdp:r.answer})}
     st.errors=0;
    }catch(e){if(stage!==st)return;status.textContent=e.message;if((st.errors=(st.errors||0)+1)>=3){await shutdown();toast(e.message)}}
    finally{st.busy=false}
   }
   if(stage===st){st.tick=setInterval(poll,2200);poll()}
  }catch(e){if(stage===st)await shutdown();throw e}
 }
 actions.endstage=shutdown;
 actions.live=()=>{if(confirm('Транслировать камеру и микрофон зрителям Nuo?'))return startStage()};
 actions.watch=async id=>{if(id===user())return;rooms=await room('list');const r=rooms.find(x=>x.host===id);if(!r)throw Error('Эфир завершён');return startStage(id,r.clip,r.token)};
 actions.together=id=>startStage(null,id);

 // Writing tools use browser models when available. No automatic sharing of personal text.
 async function develop(mode,text){
  if(!text)throw Error('Добавьте текст');
  if(mode==='translate'){
   const sourceLanguage=$('#ev-src').value,targetLanguage=$('#ev-dst').value;
   if(sourceLanguage===targetLanguage)return text;
   if(!window.Translator)throw Error('На этом устройстве нет локального переводчика');
   const model=await Translator.create({sourceLanguage,targetLanguage});
   try{return await model.translate(text)}finally{model.destroy()}
  }
  if(window.LanguageModel&&await LanguageModel.availability()!=='unavailable'){
   const model=await LanguageModel.create();
   try{return await model.prompt((mode==='reply'?'Предложи вежливый короткий ответ на сообщение':'Напиши короткое описание для соцсети по теме')+' на языке исходного текста. Без пояснений.\n'+text)}finally{model.destroy()}
  }
  const tags=[...new Set(text.match(/[\p{L}]{5,}/gu)||[])].slice(0,4).map(t=>'#'+t).join(' ');
  return mode==='reply'?(/[\?？]/.test(text)?'Хороший вопрос. Дай мне немного времени, я уточню.':'Спасибо, что поделились! Расскажете подробнее?'):text.trim()+'\n\nА как это было у вас?\n'+tags;
 }
 actions.messageAI=(id,t)=>{const m=ctx.menuMessage(t.closest('.rxb'));if(m?.t)assistant(m.t,true)};
 function assistant(text='',reply=false){
  const langs=`<option value="ru">Русский</option><option value="uz">O‘zbek</option><option value="en">English</option>`;
  sheet('Эдис',`${note(window.LanguageModel?'Локальная модель браузера, при недоступности — шаблоны. Модели могут потребовать загрузки.':'На этом устройстве доступны локальные шаблоны ответов и хештеги.')}<textarea rows="4" id="ev-prompt" maxlength="1800" placeholder="Тема поста или сообщение">${esc(text)}</textarea><div class="ev-row">${main('caption','Описание')+action('reply','Ответ')}</div>
  ${window.Translator||cloudAvailable?`<div class="ev-grid"><label>С языка<select id="ev-src">${langs}</select></label><label>На язык<select id="ev-dst">${langs}</select></label></div>${window.Translator?action('translate','Перевести'):''}`:note('Локальный переводчик браузера недоступен.')}
  <textarea rows="4" id="ev-output" placeholder="Результат можно изменить"></textarea>${cloudPanel()}${main(reply?'insertReply':'insertPost',reply?'Вставить в чат':'Вставить в пост')}`,reply?'':'hub');
  if($('#ev-dst'))$('#ev-dst').value='en'
 }
 actions.assistant=()=>assistant();
 for(const k of ['caption','reply','translate'])actions[k]=async()=>{const out=$('#ev-output');out.value=await develop(k,$('#ev-prompt').value.trim())};
 actions.insertReply=()=>{const s=$('#ev-output').value.trim();if(s&&$('#ci')){closeSh();$('#ci').value=s;$('#ci').dispatchEvent(new Event('input'));$('#ci').focus()}};
 actions.insertPost=()=>{const s=$('#ev-output').value.trim();if(s)ctx.insert(s)};
 function composeExtras(D){
  return `<div class="ev-strip">${action('captionHere','✦ Описание','','ev-chip')}${D.imgs.length?action('enhance','Улучшить фото','','ev-chip')+action('removeBg','Убрать фон','','ev-chip'):''}</div><div class="ev-form"><label>Раздел<select id="ev-section"><option value="">Лента</option>${Object.entries(categories).map(([k,v])=>`<option value="${k}" ${D.category===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Музыка<select id="ev-mus">${songOptions(D.song)}</select></label></div>`
 }
 function bindCompose(D){
  $('#ev-section').onchange=e=>D.category=e.target.value;
  $('#ev-mus').onchange=e=>D.song=e.target.value===''?null:+e.target.value;
  actions.captionHere=async()=>{const t=$('#ct');const result=await develop('caption',t.value.trim());if(t.isConnected)t.value=D.text=result.slice(0,2000)};
  async function imageTool(bg){
   const src=D.imgs.at(-1);if(!src)return;
   const image=new Image();image.src=src;await image.decode();
   const c=document.createElement('canvas'),g=c.getContext('2d');c.width=image.width;c.height=image.height;
   if(!bg)g.filter='contrast(1.1) saturate(1.15) brightness(1.035)';
   g.drawImage(image,0,0);
   if(bg){
    const pixels=g.getImageData(0,0,c.width,c.height),a=pixels.data;
    for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-a[0])+Math.abs(a[i+1]-a[1])+Math.abs(a[i+2]-a[2])<75)a[i+3]=0;
    g.putImageData(pixels,0,0)
   }
   if(confirm(bg?'Удалить однотонный фон по цвету верхнего левого угла на последнем фото?':'Улучшить контраст и цвет последнего фото?')){D.imgs[D.imgs.length-1]=c.toDataURL(bg?'image/png':'image/jpeg',.93);ctx.compose()}
  }
  actions.enhance=()=>imageTool(false);actions.removeBg=()=>imageTool(true)
 }
 let cloudAvailable=false;
 async function cloud(kind,body){
  if(!cloudAvailable||!state.owner)throw Error('Облачный режим выключен');
  if(!confirm('Отправить '+(kind==='speech'?'аудиодорожку':'текст')+' в OpenAI для обработки? Поставщик может взимать плату с владельца ключа.'))return;
  const session=(await auth(db().auth.getSession())).session;
  const res=await fetch('/api/edis',{method:'POST',headers:{'Content-Type':'application/json','X-Nuo-Anon':ctx.anon,Authorization:'Bearer '+session.access_token},body:JSON.stringify({kind,...body})});
  if(!res.ok)throw Error(res.status===429?'Подождите несколько секунд':'Облачная обработка недоступна');
  return res.json()
 }
 actions.cloud=async(kind,t)=>{
  const text=$('#ev-prompt').value.trim();if(!text)throw Error('Введите текст');
  const out=await cloud(kind,{text,target:$('#ev-dst')?.value||'en'});if(!out||!t.isConnected)return;
  if(out.image){
   const src='data:image/png;base64,'+out.image;const preview=$('#ev-generated');preview.src=src;preview.hidden=false;
   $('#ev-attach').hidden=false;$('#ev-attach').onclick=()=>ctx.attach(src)
  }else $('#ev-output').value=out.text
 };
 function cloudPanel(){
  if(!cloudAvailable||!state.owner)return '';
  return `<div class="ev-panel"><b>Обработка в OpenAI</b>${note('Только владелец · каждый запрос требует подтверждения.')}<div class="ev-row">${[['caption','Описание'],['reply','Ответ'],['translate','Перевод'],['image','Изображение']].map(([k,t])=>action('cloud',t,k)).join('')}</div><img hidden id="ev-generated" alt="Предпросмотр" style="width:100%"><button class="btn" hidden id="ev-attach">Добавить к посту</button></div>`
 }
 async function transcribe(rd){
  const v=$('#sh video');if(!v||!v.duration||v.duration>65)throw Error('Поддерживается ролик до 65 секунд');
  const audio=new AudioContext();
  try{
   const decoded=await audio.decodeAudioData(await rd.file.arrayBuffer());
   const context=new OfflineAudioContext(1,Math.ceil(16000*decoded.duration),16000),source=context.createBufferSource();
   source.buffer=decoded;source.connect(context.destination);source.start();
   const samples=(await context.startRendering()).getChannelData(0),data=new Uint8Array(44+samples.length*2),view=new DataView(data.buffer);
   const write=(i,s)=>data.set(new TextEncoder().encode(s),i);
   write(0,'RIFF');write(8,'WAVEfmt ');write(36,'data');
   for(const [offset,n] of [[4,data.length-8],[16,16],[24,16000],[28,32000],[40,data.length-44]])view.setUint32(offset,n,true);
   for(const [offset,n] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(offset,n,true);
   samples.forEach((x,i)=>view.setInt16(44+2*i,Math.max(-1,Math.min(1,x))*32767,true));
   let raw='';for(let i=0;i<data.length;i+=16384)raw+=String.fromCharCode(...data.subarray(i,i+16384));
   const out=await cloud('speech',{audio:btoa(raw)});
   if(out?.cues&&v.isConnected){rd.cut={start:0,end:0,...rd.cut,cues:out.cues};toast('Субтитры готовы · '+out.cues.length)}
  }finally{audio.close()}
 }
 // Optional 360p variant. Recording is local, in real time, with the original kept intact.
 const encodeSupport=()=>!!(window.MediaRecorder?.isTypeSupported?.('video/webm;codecs=vp8,opus')&&HTMLCanvasElement.prototype.captureStream&&window.AudioContext);
 async function encode(rd,button){
  const v=$('#sh video');if(!v||!v.duration||v.duration>90)throw Error('Выберите видео до 90 секунд');
  const c=document.createElement('canvas'),g=c.getContext('2d'),scale=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));
  c.width=Math.max(2,2*Math.round(v.videoWidth*scale/2));c.height=Math.max(2,2*Math.round(v.videoHeight*scale/2));
  const draw=()=>g.drawImage(v,0,0,c.width,c.height);
  const original=v.ontimeupdate,submit=$('[data-a=pubreel]');submit.disabled=true;v.ontimeupdate=null;v.loop=false;v.currentTime=0;
  const audio=new AudioContext(),sink=audio.createMediaStreamDestination(),muted=v.muted;
  let source=sink.stream,stream,interval,rec,stop;
  try{
   audio.createMediaElementSource(v).connect(sink);v.muted=false;
   await audio.resume();draw();stream=c.captureStream(24);
   for(const track of source.getAudioTracks())stream.addTrack(track);
   rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:540000,audioBitsPerSecond:64000});
   const chunks=[];
   await new Promise((resolve,reject)=>{
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    rec.onstop=resolve;rec.onerror=()=>reject(Error('Сжатие прервано'));
    rec.start(500);v.play().catch(reject);const began=Date.now();
    stop=()=>{if(rec.state!=='inactive')rec.stop()};
    v.onended=stop;
    interval=setInterval(()=>{
     if(!v.isConnected||!$('#sh.open')||document.hidden||Date.now()-began>100000){reject(Error('Сжатие прервано'));return}
     draw();button.textContent='Сжатие · '+Math.floor(100*v.currentTime/v.duration)+'%'
    },42)
   });
   const variant=new Blob(chunks,{type:'video/webm'});
   if(!variant.size)throw Error('Нет данных кодировщика на этом устройстве');
   if(variant.size>=rd.file.size)throw Error('Оригинал уже достаточно компактный');
   rd.low=variant;button.textContent='Готово · '+(variant.size/1048576).toFixed(1)+' МБ'
  }finally{
   clearInterval(interval);stop?.();v.onended=null;v.ontimeupdate=original;v.muted=muted;audio.close();
   for(const s of [source,stream])s?.getTracks().forEach(t=>t.stop());
   if(v.isConnected&&$('#sh.open')){const preview=v.cloneNode();preview.loop=true;preview.muted=true;v.replaceWith(preview);bindEdit(rd);preview.play().catch(()=>{})}
   if(!rd.low)button.textContent='Создать экономичную версию';submit.disabled=false
  }
 }
 function videoSrc(r){
  const n=navigator.connection;
  return r.low&&document.createElement('video').canPlayType('video/webm;codecs="vp8,opus"')&&(S.settings.dataSaver||n?.saveData||['slow-2g','2g','3g'].includes(n?.effectiveType))?r.low:r.vid
 }


 function reelEdit(rd){
  if(rd.type!=='v')return '';
  const c=rd.cut||{};
  return `<div class="ev-form"><b>Монтаж при просмотре</b><small>Исходный ролик загружается целиком. Таймкоды управляют просмотром в Nuo.</small><div class="ev-grid"><label>Начало, с<input id="ev-from" type="number" min="0" value="${Number(c.start)||0}"></label><label>Конец, с<input id="ev-until" type="number" min="0" value="${Number(c.end)||''}" placeholder="Весь"></label></div><label>Подпись на видео<input id="ev-subtitle" maxlength="140" value="${esc(c.caption)}"></label>${cloudAvailable?action('subtitles','Распознать речь · OpenAI'):''}${encodeSupport()?action('encode','Создать экономичную версию')+note('До 90 с · держите окно открытым до конца видео. На медленной сети Nuo выберет меньший файл.') : ''}<label>Фильтр<select id="ev-filter">${['Оригинал','Кино','Моно','Яркий'].map((s,i)=>`<option value="${i}" ${c.filter===i?'selected':''}>${s}</option>`).join('')}</select></label></div>`
 }
 function bindEdit(rd){
  const v=$('#sh video');if(!v||!$('#ev-from'))return;
  actions.encode=(id,b)=>encode(rd,b);actions.subtitles=()=>transcribe(rd);
  const change=()=>{rd.cut={...rd.cut,start:Math.max(0,+$('#ev-from').value),end:Math.max(0,+$('#ev-until').value),caption:$('#ev-subtitle').value,filter:+$('#ev-filter').value};v.style.filter=filter(rd.cut);if(v.duration&&rd.cut.start<v.duration)v.currentTime=rd.cut.start};
  for(const el of document.querySelectorAll('#sh .ev-form input,#sh .ev-form select'))el.oninput=change;
  v.ontimeupdate=()=>{const c=rd.cut;if(c&&c.end>c.start&&v.currentTime>=c.end&&c.start<v.duration)v.currentTime=c.start};
 }
 function filter(c){return ['none','sepia(.3) contrast(1.12)','grayscale(1)','saturate(1.55)'][Number(c?.filter)]||'none'}
 return {actions,run,sync,cleanup,ready,gate,forget,authSlots,slot,observe,ribbon,nextButton,profileForm,profileHeader,profileTools,readProfile,pinLine,story,notify,presence,composeExtras,bindCompose,reelEdit,bindEdit,filter,videoSrc,promoted,
  online:id=>state.online?.includes(who(id)),frame:id=>state.frames?.includes(who(id)),
  visit:id=>{if(id!=='me'&&S.settings.online&&idOK(id))rpc('visit',{id}).catch(()=>{})},
  get state(){return state},get premium(){return premium()}
 }
};
