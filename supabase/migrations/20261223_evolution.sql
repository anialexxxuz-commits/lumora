-- Nuo Evolution. No service keys, no payment processing. Private storage is RPC-only.
create schema if not exists nuo_core;
revoke all on schema nuo_core from public, anon, authenticated;
grant usage on schema nuo_core to authenticated;
alter default privileges in schema nuo_core revoke execute on functions from public;
create table nuo_core.accounts (
 uid uuid primary key references public.profiles on delete cascade,
 balance int not null default 0 check(balance>=0),
 claimed date, premium timestamptz, requested timestamptz, seen timestamptz,
 district text, intro text, adult boolean not null default false, frame boolean default false
);
create table nuo_core.ledger(
 id bigint generated always as identity primary key,
 uid uuid not null references public.profiles on delete cascade, kind text not null,
 amount int not null, peer uuid, created timestamptz default now()
);
create index on nuo_core.ledger(uid,id desc);
create table nuo_core.support(
 fan uuid references public.profiles on delete cascade, creator uuid references public.profiles on delete cascade,
 until_at timestamptz not null, primary key(fan,creator)
);
create table nuo_core.promos(
 post_id uuid primary key references public.posts on delete cascade, until_at timestamptz not null
);
create table nuo_core.visits(
 target uuid references public.profiles on delete cascade, visitor uuid references public.profiles on delete cascade,
 day date default current_date, primary key(target,day,visitor)
);
create table nuo_core.views(
 story uuid references public.auras on delete cascade, viewer uuid references public.profiles on delete cascade,
 vote text check(vote in ('y','n')), primary key(story,viewer)
);
create table nuo_core.matches(
 admirer uuid references public.profiles on delete cascade, target uuid references public.profiles on delete cascade,
 primary key(admirer,target)
);
create table nuo_core.audit(
 id bigint generated always as identity primary key, actor uuid, action text not null, target uuid, detail text, created timestamptz default now()
);
create table nuo_core.moderators(uid uuid primary key references public.profiles on delete cascade);
create table nuo_core.preferences(
 id boolean primary key default true check(id), maintenance boolean default false,
 labs boolean default true, accent text default ''
);
insert into nuo_core.preferences default values;
alter table public.groups add column broadcast_only boolean not null default false;

-- Security definer helpers keep auth tables and access checks out of exposed schemas.
create function nuo_core.session_ok() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (auth.jwt()->>'aal'='aal2' or not exists
 (select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified'))
$$;
create function nuo_core.contact(who uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=who and not banned)
 and not exists(select 1 from public.blocks where (blocker=who and blocked=auth.uid()) or (blocked=who and blocker=auth.uid()))
$$;
create function nuo_core.subscribed(who uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from nuo_core.support where fan=auth.uid() and creator=who and until_at>now())
$$;
create function nuo_core.can_post(g uuid) returns boolean language sql stable security definer set search_path='' as $$
 select g is null or exists(select from public.groups gr join public.group_members m on m.group_id=gr.id
 where gr.id=g and m.user_id=auth.uid() and (not gr.broadcast_only or gr.owner=auth.uid()))
$$;
grant execute on function nuo_core.session_ok(),nuo_core.contact(uuid),nuo_core.subscribed(uuid),nuo_core.can_post(uuid) to authenticated;

do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='public' and rowsecurity
 loop
   execute format('create policy evolution_aal on public.%I as restrictive for all to authenticated using ((select nuo_core.session_ok())) with check ((select nuo_core.session_ok()))',t);
 end loop;
end $$;
create policy evolution_audience on public.posts as restrictive for select to authenticated
 using (author=auth.uid() or (nuo_core.contact(author) and (open_at is null or open_at<=now())
 and (extra->>'excl' is distinct from 'true' or nuo_core.subscribed(author))));
create policy evolution_anon on public.posts as restrictive for select to anon using(false);
create policy evolution_channel on public.posts as restrictive for insert to authenticated with check (nuo_core.can_post(group_id));
create policy evolution_channel_edit on public.posts as restrictive for update to authenticated using (true) with check (nuo_core.can_post(group_id));
create policy evolution_stories on public.auras as restrictive for select to authenticated
 using (author=auth.uid() or (nuo_core.contact(author) and (data->>'close' is distinct from 'true' or public.is_close(author))));
create policy evolution_anon on public.auras as restrictive for select to anon using(false);

-- Keep writes atomic, including both sides of internal transfers.
create function nuo_core.credit(who uuid,delta int,why text,other_id uuid) returns void
language plpgsql set search_path='' as $$
begin
 insert into nuo_core.accounts(uid) values(who) on conflict do nothing;
 update nuo_core.accounts set balance=balance+delta where uid=who and balance+delta>=0;
 if not found then raise exception 'Недостаточно искр'; end if;
 insert into nuo_core.ledger(uid,kind,amount,peer) values(who,why,delta,other_id);
end $$;
revoke all on function nuo_core.credit(uuid,int,text,uuid) from public,anon,authenticated;

create function nuo_core.run(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path=nuo_core,pg_catalog as $$
declare
 me uuid:=auth.uid(); dest uuid:=(args->>'id')::uuid; amt int:=(args->>'n')::int;
 val boolean:=(args->>'on')::boolean; txt text:=trim(args->>'text'); result jsonb;
 owner_mode boolean:=me='c5d7a86e-1865-4924-9eb6-adcf9db76dbe' and public.is_admin();
 mod_mode boolean:=owner_mode or exists(select from moderators where uid=me);
 rec public.reports; today_utc date:=(now() at time zone 'UTC')::date;
begin
 if not coalesce(session_ok(),false) or public.is_banned(me) then raise exception 'Необходим вход'; end if;
 if op='state' then
  return jsonb_build_object(
   'owner',owner_mode,'moderator',mod_mode,'config',(select to_jsonb(p) from preferences p),
   'announcement',(select announcement from public.app_config where id=1),
   'balance',coalesce((select balance from accounts where uid=me),0),
   'claimed',coalesce((select claimed=today_utc from accounts where uid=me),false),
   'requested',exists(select from accounts where uid=me and requested is not null),
   'premium',(select premium from accounts where uid=me),
   'frames',(select jsonb_agg(uid) from accounts where frame=true),
   'online',(select jsonb_agg(uid) from accounts where seen>now()-interval '100 seconds' and contact(uid)),
   'subs',(select jsonb_object_agg(creator,until_at) from support where fan=me and until_at>now()),
   'promos',(select jsonb_object_agg(post_id,until_at) from promos where until_at>now()),
   'visits',(select count(*) from visits where target=me and day>=current_date-29),
   'trend',(select jsonb_agg(v order by dt) from (select current_date-i dt,(select count(*) from visits where target=me and day=current_date-i) v from generate_series(0,29) i) d));
 elsif op='sessions' then
  select jsonb_agg(jsonb_build_object('agent',left(user_agent,180),'time',coalesce(refreshed_at,created_at),'current',id::text=auth.jwt()->>'session_id') order by created_at desc)
  into result from auth.sessions where user_id=me and (not_after is null or not_after>now());
  return coalesce(result,'[]');
 elsif op='history' then
  select jsonb_agg(to_jsonb(l)) into result from (select kind,amount,peer,created from ledger where uid=me order by id desc limit 60) l;
  return coalesce(result,'[]');
 elsif op='presence' then
  insert into accounts(uid,seen) values(me,case when val then now() end) on conflict(uid) do update set seen=excluded.seen;
 elsif op='visit' then
  if dest<>me and contact(dest) then insert into visits(target,visitor) values(dest,me) on conflict do nothing; end if;
 elsif op='claim' then
  insert into accounts(uid) values(me) on conflict do nothing;
  update accounts set claimed=today_utc where uid=me and claimed is distinct from today_utc;
  if not found then raise exception 'Сегодня бонус уже получен';end if;
  perform credit(me,10,'Бонус дня',null);
 elsif op in ('gift','subscribe') then
  if dest=me or not contact(dest) then raise exception 'Получатель недоступен';end if;
  if op='subscribe' then
   if not exists(select from public.profiles where id=dest and extra->>'creator'='true') then raise exception 'Подписка недоступна';end if;
   insert into support values(me,dest,now()+interval '30 days') on conflict(fan,creator) do update set until_at=excluded.until_at where support.until_at<=now();
   if not found then raise exception 'Подписка уже действует';end if;
   amt:=30;
  elsif amt is null or amt not in (10,50,100,500) then raise exception 'Неверная сумма';end if;
  perform 1 from accounts where uid in (me,dest) order by uid for update;
  perform credit(me,-amt,case when op='gift' then 'Подарок' else 'Подписка' end,dest);
  perform credit(dest,amt,case when op='gift' then 'Получен подарок' else 'Новый спонсор' end,me);
 elsif op='premium' then
  perform credit(me,-100,'Premium · 30 дней',null);
  update accounts set premium=greatest(now(),premium)+interval '30 days' where uid=me;
 elsif op='frame' then
  perform credit(me,-20,'Рамка «Орбита»',null);
  update accounts set frame=true where uid=me and not frame;
  if not found then raise exception 'Рамка уже куплена'; end if;
 elsif op='promote' then
  if amt is null or amt not in (50,100,250) or not exists(select from public.posts where id=dest and author=me and audience='all' and kind='post' and publish_at<=now() and (open_at is null or open_at<=now()) and extra->>'excl' is distinct from 'true' and mod_status='ok') or exists(select from public.profiles where id=me and private) then raise exception 'Можно продвигать только открытые посты'; end if;
  perform credit(me,-amt,'Продвижение',dest);
  insert into promos values(dest,now()+make_interval(days=>case amt when 50 then 1 when 100 then 3 else 7 end)) on conflict(post_id) do update set until_at=excluded.until_at where promos.until_at<=now();
  if not found then raise exception 'Пост уже продвигается'; end if;
 elsif op='request' then
  insert into accounts(uid,requested) values(me,now()) on conflict(uid) do update set requested=now();
 elsif op='story' then
  if not exists(select from public.auras where id=dest and created_at>now()-interval '24 hours' and public.can_see_author(author) and contact(author)
    and (author=me or data->>'close' is distinct from 'true' or public.is_close(author))) then raise exception 'Аура недоступна';end if;
  if not exists(select from public.auras where id=dest and author=me) and (val is true or txt is not null) then
    insert into views values(dest,me,txt) on conflict(story,viewer) do update set vote=coalesce(views.vote,excluded.vote);
  end if;
  select jsonb_build_object('y',count(*) filter(where vote='y'),'n',count(*) filter(where vote='n'),
    'voted',max(vote) filter(where viewer=me),'viewers',case when exists(select from public.auras where id=dest and author=me) then jsonb_agg(viewer) end) into result from views where story=dest;
  return result;
 elsif op='optin' then
  if val is true then
   if coalesce(length(txt),0) not between 2 and 60 or coalesce(length(trim(args->>'intro')),0) not between 3 and 180 or args->>'adult' is distinct from 'true' then raise exception 'Заполните анкету и подтвердите возраст'; end if;
   insert into accounts(uid,district,intro,adult) values(me,txt,trim(args->>'intro'),true) on conflict(uid) do update set district=excluded.district,intro=excluded.intro,adult=true;
  else
   update accounts set district=null,intro=null,adult=false where uid=me;
   delete from matches where admirer=me or target=me;
  end if;
 elsif op='match' then
  if dest=me or not contact(dest) or not exists(select from accounts a join accounts b on lower(a.district)=lower(b.district) where a.uid=me and b.uid=dest and a.adult and b.adult) then raise exception 'Анкета недоступна';end if;
  if val then insert into matches values(me,dest) on conflict do nothing;else delete from matches where admirer=me and target=dest; end if;
 elsif op='nearby' then
  select jsonb_agg(jsonb_build_object('id',b.uid,'district',b.district,'intro',b.intro,'liked',m.admirer is not null,'mutual',m.admirer is not null and n.admirer is not null)) into result
   from accounts a join accounts b on lower(a.district)=lower(b.district)
   left join matches m on m.admirer=a.uid and m.target=b.uid left join matches n on n.admirer=b.uid and n.target=a.uid
   where a.uid=me and a.adult and b.adult and contact(b.uid);
  return coalesce(result,'[]');
 elsif op='moderation' and mod_mode then
   select jsonb_agg(to_jsonb(t)) into result from
   (select r.id,r.reason,r.post_id,r.target_user,r.comment_id,r.created_at,case when r.comment_id is null then p.text else c.text end as content
    from public.reports r left join public.posts p on r.post_id=p.id left join public.comments c on c.id=r.comment_id
    where r.status='open' order by r.created_at desc limit 100) t;
   return coalesce(result,'[]');
 elsif op in ('approve','hide') and mod_mode then
   select * into rec from public.reports where id=dest and status='open' for update;
   if not found then raise exception 'Жалоба уже закрыта'; end if;
   if rec.comment_id is not null then
    update public.comments set mod_status=case when op='approve' then 'ok' else 'review' end where id=rec.comment_id;
   elsif rec.post_id is not null then
    update public.posts set mod_status=case when op='approve' then 'ok' else 'review' end where id=rec.post_id;
   end if;
   update public.reports set status='closed' where id=dest;
   insert into audit(actor,action,target,detail) values(me,op,dest,rec.reason);
 elsif op='panel' and owner_mode then
   return jsonb_build_object('audit',(select jsonb_agg(to_jsonb(a)) from (select * from audit order by id desc limit 40)a),
    'requests',(select jsonb_agg(uid) from accounts where requested is not null),'mods',(select jsonb_agg(uid) from moderators),
    'premium',(select jsonb_agg(uid) from accounts where premium>now()),
    'promos',(select jsonb_agg(post_id) from promos where until_at>now()),
    'mod_on',(select mod_on from public.app_config where id=1),'server',clock_timestamp());
 elsif owner_mode then
   if op='configure' then
    if length(txt)>280 or coalesce(args->>'accent','') !~ '^(#[0-9a-fA-F]{6})?$' then raise exception 'Проверьте настройки'; end if;
    update public.app_config set announcement=nullif(txt,''),mod_on=coalesce((args->>'mod')::boolean,true),updated_at=now() where id=1;
    update preferences set maintenance=coalesce(val,false),labs=coalesce((args->>'labs')::boolean,true),accent=coalesce(args->>'accent','');
   elsif op='verify' then
    perform public.admin_set(dest,val,null);
    update accounts set requested=null where uid=dest;
   elsif op='ban' and dest<>me then perform public.admin_set(dest,null,val);
   elsif op='grant' and amt between -10000 and 10000 and amt<>0 then perform credit(dest,amt,'Корректировка владельца',me);
   elsif op='pro' then
    insert into accounts(uid,premium) values(dest,case when val then now()+interval '30 days' end) on conflict(uid) do update set premium=excluded.premium;
   elsif op='moderator' and dest<>me then
    if val then insert into moderators values(dest) on conflict do nothing;else delete from moderators where uid=dest;end if;
   elsif op='stop' then delete from promos where post_id=dest;
   else raise exception 'Неизвестная операция'; end if;
   insert into audit(actor,action,target,detail) values(me,op,dest,left(args::text,450));
 else raise exception 'Нет доступа';end if;
 return 'true'::jsonb;
end $$;
revoke all on function nuo_core.run(text,jsonb) from public,anon;
grant execute on function nuo_core.run(text,jsonb) to authenticated;
create function public.nuo_evolution(op text, args jsonb default '{}') returns jsonb
 language sql security invoker set search_path='' as $$ select nuo_core.run(op,args) $$;
revoke all on function public.nuo_evolution(text,jsonb) from public,anon;
grant execute on function public.nuo_evolution(text,jsonb) to authenticated;

-- Load a single page of visible older posts. The client hydrates reactions via the existing RLS tables.
create function public.nuo_page(before_at timestamptz, before_id uuid) returns setof public.posts
 language sql stable security invoker set search_path='' as $$
 select * from public.posts where (publish_at,id)<(before_at,before_id) order by publish_at desc,id desc limit 60
$$;
revoke all on function public.nuo_page(timestamptz,uuid) from public,anon;
grant execute on function public.nuo_page(timestamptz,uuid) to authenticated;

-- Small WebRTC rooms. SDP is only shared between host and requesting viewer.
create table nuo_core.rooms(
 host uuid primary key references public.profiles on delete cascade, token uuid default gen_random_uuid(),
 beat timestamptz default now(), clip uuid references public.posts on delete cascade, playing boolean default false, pos real default 0,
 changed timestamptz default now(), chat jsonb default '[]'
);
create table nuo_core.peers(
 host uuid references nuo_core.rooms on delete cascade, viewer uuid references public.profiles on delete cascade,
 beat timestamptz default now(), offer text, answer text, primary key(host,viewer)
);
create table nuo_core.capsules(
 id uuid primary key default gen_random_uuid(), sender uuid references public.profiles on delete cascade,
 recipient uuid references public.profiles on delete cascade, opens timestamptz not null, body text not null check(length(body) between 1 and 2000)
);
create index on nuo_core.capsules(recipient,opens);
create function nuo_core.room(op text,args jsonb) returns jsonb
 language plpgsql security definer set search_path=nuo_core,pg_catalog as $$
declare
 me uuid:=auth.uid(); h uuid:=(args->>'host')::uuid; v uuid:=(args->>'viewer')::uuid; txt text:=trim(args->>'text');
 c uuid:=(args->>'clip')::uuid; r rooms; output jsonb; ts timestamptz:=(args->>'opens')::timestamptz;
begin
 if not coalesce(session_ok(),false) or public.is_banned(me) then raise exception 'Необходим вход';end if;
 if op='capsules' then
  select jsonb_agg(to_jsonb(a)) into output from (select id,sender,recipient,opens,case when opens<=now() or sender=me then body end as body
    from capsules where (sender=me and contact(recipient)) or (recipient=me and contact(sender)) order by opens desc limit 150) a;
  return coalesce(output,'[]');
 elsif op='send' then
  if not contact(h) or ts<=now() or ts>now()+interval '10 years' or (select count(*) from capsules where sender=me)>=100 then raise exception 'Неверная дата, адресат или лимит капсул';end if;
  insert into capsules(sender,recipient,opens,body) values(me,h,ts,txt);return 'true';
 elsif op='cancel' then
  delete from capsules where id=c and sender=me and opens>now();return to_jsonb(found);
 elsif op='list' then
  select jsonb_agg(jsonb_build_object('host',host,'clip',clip,'token',token)) into output from rooms where beat>now()-interval '45 seconds' and contact(host) and public.can_see_author(host);
  return coalesce(output,'[]');
 elsif op='start' then
  if c is not null and not exists(select 1 from public.posts p join public.profiles u on u.id=p.author where p.id=c and p.kind='reel' and p.extra->>'v'='true' and p.audience='all' and p.mod_status='ok' and p.publish_at<=now() and not u.private and not u.banned and p.extra->>'excl' is distinct from 'true') then raise exception 'Выберите открытый видеорилс';end if;
  delete from rooms where host=me or beat<now()-interval '2 minutes';
  insert into rooms(host,clip) values(me,c) returning * into r;return to_jsonb(r.token);
 end if;
 select * into r from rooms where host=h and token=(args->>'token')::uuid and beat>now()-interval '45 seconds' for update;
 if not found or not contact(h) or not public.can_see_author(h) then raise exception 'Эфир завершён';end if;
 if op='leave' then
  if me=h then delete from rooms where host=h;else delete from peers where host=h and viewer=me;end if;return 'true';
 end if;
 delete from peers where host=h and beat<now()-interval '35 seconds';
 if h=me then
  update rooms set beat=now() where host=h;
  if op='sync' and r.clip is not null then
    update rooms set playing=(args->>'playing')::boolean,pos=greatest(0,least(86400,(args->>'pos')::real)),changed=now() where host=h;
  elsif op='answer' and length(txt) between 1 and 50000 then
   update peers set answer=txt where host=h and viewer=v and offer is not null;
  end if;
 else
  if op='join' then
   delete from peers where host=h and viewer=me;
   if (select count(*) from peers where host=h)>=(case when r.clip is null then 4 else 30 end) then raise exception 'В комнате нет свободных мест';end if;
   if r.clip is null and coalesce(length(txt),0) not between 1 and 50000 then raise exception 'Неверный запрос';end if;
   insert into peers(host,viewer,offer) values(h,me,txt);
  else
   update peers set beat=now() where host=h and viewer=me;
   if not found then raise exception 'Войдите в эфир заново';end if;
  end if;
 end if;
 if op='chat' and length(txt) between 1 and 160 and public.mod_check(txt) is null then
  update rooms set chat=(case when jsonb_array_length(chat)>=15 then chat-0 else chat end)||jsonb_build_array(jsonb_build_object('from',me,'text',txt)) where host=h;
 end if;
 select jsonb_build_object('count',(select count(*) from peers where host=h),
 'chat',(select jsonb_agg(item) from jsonb_array_elements(room.chat) item where contact((item->>'from')::uuid)),
 'peers',case when me=h then (select jsonb_agg(jsonb_build_object('id',viewer,'offer',case when answer is null then offer end)) from peers where host=h and contact(viewer))
 else null end,'answer',(select answer from peers where host=h and viewer=me),'pos',pos+case when playing then extract(epoch from now()-changed) else 0 end,'playing',playing)
 into output from rooms room where host=h;
 return output;
end $$;
revoke all on function nuo_core.room(text,jsonb) from public,anon;
grant execute on function nuo_core.room(text,jsonb) to authenticated;
create function public.nuo_room(op text,args jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$ select nuo_core.room(op,args) $$;
revoke all on function public.nuo_room(text,jsonb) from public,anon;
grant execute on function public.nuo_room(text,jsonb) to authenticated;

-- Private tables have no Data API grants. Only the owner of the checked functions can access them.
revoke all on all tables in schema nuo_core from public,anon,authenticated;
do $$ declare t text;begin
 for t in select tablename from pg_tables where schemaname='nuo_core' loop
 execute format('alter table nuo_core.%I enable row level security',t);end loop;
end $$;

-- Private media. Paths are kept in the database, signed URLs exist only in memory.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('nuo-private','nuo-private',false,52428800,array['image/jpeg','image/webp','image/gif','image/png','video/mp4','video/quicktime','video/webm','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav']);
create policy nuo_upload on storage.objects for insert to authenticated with check(
 bucket_id='nuo-private' and (storage.foldername(name))[1]=auth.uid()::text and nuo_core.session_ok() and not public.is_banned(auth.uid()));
create policy nuo_read on storage.objects for select to authenticated using(
 bucket_id='nuo-private' and nuo_core.session_ok() and not public.is_banned(auth.uid()) and (
 (storage.foldername(name))[1]=auth.uid()::text
 or exists (select 1 from public.posts p where p.author::text=split_part(objects.name,'/',1)
    and (('private:'||objects.name)=any(p.media) or ('private:'||objects.name) in (p.extra#>>'{dual,a}',p.extra#>>'{dual,b}')))
 or exists (select 1 from public.messages m where m.sender::text=split_part(objects.name,'/',1)
    and ('private:'||objects.name) in (m.body->>'img',m.body->>'circle',m.body#>>'{voice,k}') and m.body->>'deleted' is distinct from 'true')
 or exists (select 1 from public.auras a where a.author::text=split_part(objects.name,'/',1) and a.data->>'img'='private:'||objects.name)
 or exists (select 1 from public.comments c where c.author::text=split_part(objects.name,'/',1) and c.extra#>>'{echo,k}'='private:'||objects.name)
 ));
create policy nuo_remove on storage.objects for delete to authenticated using(
 bucket_id='nuo-private' and (storage.foldername(name))[1]=auth.uid()::text and nuo_core.session_ok());

-- Enforce profile comment preferences on the server.
create function nuo_core.comments_ok(pid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.posts p join public.profiles u on u.id=p.author where p.id=pid and (u.id=auth.uid() or
  (nuo_core.contact(p.author) and public.can_see_author(p.author) and p.publish_at<=now() and (p.open_at is null or p.open_at<=now())
   and (p.audience='all' or public.is_close(p.author)) and (p.extra->>'excl' is distinct from 'true' or nuo_core.subscribed(p.author))
   and (coalesce(u.extra->>'comments','all')='all' or (u.extra->>'comments'='fol' and exists(select from public.follows where follower=auth.uid() and following=u.id and status='accepted'))))))
$$;
grant execute on function nuo_core.comments_ok(uuid) to authenticated;
create policy contact_comments on public.comments as restrictive for insert to authenticated with check (nuo_core.comments_ok(post_id));
