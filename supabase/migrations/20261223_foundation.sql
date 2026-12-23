-- Nuo 3.0. Server state is private, RPCs derive identity from the current session.
create extension if not exists pg_cron;

create table nuo_core.queue(
 id uuid primary key default gen_random_uuid(),
 sender uuid not null references public.profiles on delete cascade,
 room uuid not null references public.conversations on delete cascade,
 note text not null check(length(trim(note)) between 1 and 4000),
 due timestamptz not null, vanish boolean not null default false, failed boolean not null default false
);
create index queue_due on nuo_core.queue(due) where not failed;
create index queue_user on nuo_core.queue(sender,room);
create table nuo_core.device_keys(
 person uuid primary key references public.profiles on delete cascade,
 pub text not null check(pub ~ '^[A-Za-z0-9+/]{43}=$')
);
create table nuo_core.post_watch(
 post uuid references public.posts on delete cascade,
 viewer uuid references public.profiles on delete cascade,
 day date default (timezone('UTC',now())::date),
 seconds integer not null check(seconds between 2 and 600),
 primary key(viewer,post,day)
);
create index watch_by_post on nuo_core.post_watch(post,day);
create table nuo_core.orders(
 id uuid primary key default gen_random_uuid(),
 item uuid references public.posts on delete set null,
 seller uuid not null references public.profiles on delete cascade,
 buyer uuid not null references public.profiles on delete cascade,
 title text not null, note text not null check(length(trim(note)) between 1 and 500),
 created timestamptz not null default now(), stage text not null default 'new'
 check(stage in ('new','accepted','done','cancelled')), check(seller<>buyer)
);
create unique index orders_open on nuo_core.orders(buyer,item) where stage in ('new','accepted');
create index orders_merchant on nuo_core.orders(seller,created);
create table nuo_core.products(
 id uuid primary key default gen_random_uuid(),
 seller uuid not null references public.profiles on delete cascade,
 title text not null check(length(trim(title)) between 2 and 80),
 price int not null check(price between 1 and 1000),
 content text not null check(length(trim(content)) between 1 and 10000),
 created timestamptz not null default now(), active boolean not null default true
);
create table nuo_core.sales(
 product uuid references nuo_core.products on delete cascade,
 buyer uuid references public.profiles on delete cascade,
 created timestamptz default now(), primary key(product,buyer)
);
create index sales_by_buyer on nuo_core.sales(buyer);
do $$ declare t text;begin
 foreach t in array array['queue','device_keys','post_watch','orders','products','sales'] loop
 execute format('alter table nuo_core.%I enable row level security',t);
 execute format('revoke all on nuo_core.%I from public,anon,authenticated',t);
 end loop;
end $$;

create function nuo_core.room_ok(c uuid, who_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.conversation_members m join public.conversations r on r.id=m.conv_id
 where m.conv_id=c and m.user_id=who_id and not public.is_banned(who_id)
 and (r.is_group or exists(select from public.conversation_members p where p.conv_id=c and p.user_id<>who_id
 and not public.is_banned(p.user_id) and not exists(select from public.blocks b where
 (b.blocker=p.user_id and b.blocked=who_id) or (b.blocked=p.user_id and b.blocker=who_id)))))
$$;
revoke all on function nuo_core.room_ok(uuid,uuid) from public,anon;
grant execute on function nuo_core.room_ok(uuid,uuid) to authenticated;
create policy nuo_send_member on public.messages as restrictive for insert to authenticated
 with check(nuo_core.room_ok(conv_id,auth.uid()));

-- Deliver from the server even when both devices are offline. Never retry a denied message.
create function nuo_core.deliver_queue() returns void language plpgsql security definer set search_path='' as $$
declare r record;
begin
 for r in select * from nuo_core.queue where not failed and due<=now() order by due limit 100 for update skip locked loop
  begin
   if not nuo_core.room_ok(r.room,r.sender) then raise exception 'closed'; end if;
   insert into public.messages(id,conv_id,sender,body,expires_at)
   values(r.id,r.room,r.sender,jsonb_build_object('t',r.note,'scheduled',true),case when r.vanish then now()+interval '1 day' end);
   delete from nuo_core.queue where id=r.id;
  exception when others then update nuo_core.queue set failed=true where id=r.id;
  end;
 end loop;
 delete from nuo_core.queue where failed and due < now()-interval '7 days';
 delete from nuo_core.post_watch where day < current_date-30;
end $$;
revoke all on function nuo_core.deliver_queue() from public,anon,authenticated;
select cron.schedule('nuo-deliver','* * * * *','select nuo_core.deliver_queue()');

-- Separate bucket for downloads. Only a sender can attach their own object to a room.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('nuo-docs','nuo-docs',false,10485760,array['application/octet-stream']);
create policy nuo_doc_add on storage.objects for insert to authenticated with check(
 bucket_id='nuo-docs' and (storage.foldername(name))[1]=auth.uid()::text and nuo_core.session_ok() and not public.is_banned(auth.uid()));
create policy nuo_doc_get on storage.objects for select to authenticated using(
 bucket_id='nuo-docs' and nuo_core.session_ok() and not public.is_banned(auth.uid()) and (
 (storage.foldername(name))[1]=auth.uid()::text or exists(select from public.messages m
 where m.sender::text=split_part(objects.name,'/',1) and m.body#>>'{attachment,path}'=objects.name
 and m.body->>'deleted' is distinct from 'true' and public.is_member(m.conv_id)
 and (m.expires_at is null or m.expires_at>now()) and nuo_core.contact(m.sender))));
create policy nuo_doc_del on storage.objects for delete to authenticated using(
 bucket_id='nuo-docs' and (storage.foldername(name))[1]=auth.uid()::text and nuo_core.session_ok());

create function nuo_core.visible_item(k uuid) returns uuid language sql stable security definer set search_path='' as $$
 select p.author from public.posts p where p.id=k and p.author<>auth.uid() and p.mod_status='ok'
 and nuo_core.contact(p.author) and public.can_see_author(p.author)
 and (p.audience='all' or public.is_close(p.author)) and p.publish_at<=now() and (p.open_at is null or p.open_at<=now())
 and (p.extra->>'excl' is distinct from 'true' or nuo_core.subscribed(p.author))
$$;
revoke all on function nuo_core.visible_item(uuid) from public,anon,authenticated;
create function nuo_core.foundation(op text, x jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); k uuid:=(x->>'id')::uuid; dest uuid; item record; due_at timestamptz; stamp date:=timezone('UTC',now())::date;
begin
 if not coalesce(nuo_core.session_ok(),false) or public.is_banned(me) or length(x::text)>24000 then raise exception 'denied'; end if;
 if op='watch' then
  for item in select * from jsonb_to_recordset(x->'events') e(id uuid,sec int) limit 25 loop
   if item.sec>=2 and nuo_core.visible_item(item.id) is not null then
    insert into nuo_core.post_watch values(item.id,me,stamp,least(600,item.sec))
    on conflict(viewer,post,day) do update set seconds=greatest(nuo_core.post_watch.seconds,excluded.seconds);
   end if;
  end loop;
 elsif op='forget' then delete from nuo_core.post_watch where viewer=me;
 elsif op='insights' then
  return coalesce((select jsonb_agg(t) from (select v.post,count(distinct v.viewer) reach,
   count(*) impressions,sum(v.seconds) seconds from nuo_core.post_watch v join public.posts p on p.id=v.post
   where p.author=me and day>stamp-30 group by v.post order by count(*) desc limit 100) t),'[]');
 elsif op in ('later','queue','cancel','keys','register') then
  if not nuo_core.room_ok(k,me) then raise exception 'room denied'; end if;
  if op='later' then
   due_at:=(x->>'due')::timestamptz;
   if due_at<=now() or due_at>now()+interval '90 days' or (select count(*) from nuo_core.queue where sender=me)>=50 then raise exception 'schedule limit'; end if;
   insert into nuo_core.queue(sender,room,note,due,vanish) values(me,k,x->>'text',due_at,coalesce((x->>'vanish')::boolean,false));
  elsif op='cancel' then
   delete from nuo_core.queue where sender=me and room=k and id=(x->>'message')::uuid;
   if not found then raise exception 'expired'; end if;
  elsif op='queue' then
   return coalesce((select jsonb_agg(t order by t.due) from (select id,note,due,failed from nuo_core.queue where sender=me and room=k)t),'[]');
  else
   if not exists(select from public.conversations where id=k and not is_group) then raise exception 'only dm'; end if;
   if op='register' then
    insert into nuo_core.device_keys values(me,x->>'pub') on conflict(person) do update set pub=excluded.pub
     where nuo_core.device_keys.pub=excluded.pub or nuo_core.device_keys.pub=x->>'replace';
    if not found then raise exception 'key conflict'; end if;
   end if;
   return coalesce((select jsonb_object_agg(d.person,d.pub) from nuo_core.device_keys d join public.conversation_members m
    on m.user_id=d.person and m.conv_id=k),'{}');
  end if;
 elsif op='order' then
  dest:=nuo_core.visible_item(k);
  if dest is null or (select count(*) from nuo_core.orders where buyer=me and created>now()-interval '24 hours')>=20 then raise exception 'order limit'; end if;
  insert into nuo_core.orders(item,seller,buyer,title,note)
  select k,dest,me,left(coalesce(p.text,''),120),x->>'text' from public.posts p where p.id=k and p.extra->>'category' in ('market','jobs','events');
  if not found then raise exception 'unavailable'; end if;
 elsif op='orders' then
  return coalesce((select jsonb_agg(t) from (select * from nuo_core.orders where buyer=me or seller=me order by created desc limit 100)t),'[]');
 elsif op='stage' then
  update nuo_core.orders set stage=x->>'stage' where id=k and (
    (me=seller and ((stage='new' and x->>'stage'='accepted') or (stage='accepted' and x->>'stage'='done')))
    or (me in (seller,buyer) and stage in ('accepted','new') and x->>'stage'='cancelled'));
  if not found then raise exception 'stage denied'; end if;
 elsif op='publish' then
  if (select count(*) from nuo_core.products where seller=me and created>now()-interval '1 day')>=10 then raise exception 'limit'; end if;
  insert into nuo_core.products(seller,title,price,content) values(me,x->>'title',(x->>'price')::int,x->>'content');
 elsif op='retire' then
  update nuo_core.products set active=false where id=k and seller=me;
 elsif op='products' then
  return coalesce((select jsonb_agg(t) from (select p.id,p.title,p.seller,p.price,p.active,
   case when p.seller=me or s.buyer=me then p.content end as content,
   case when p.seller=me then (select count(*) from nuo_core.sales z where z.product=p.id) end as sales
   from nuo_core.products p left join nuo_core.sales s on s.product=p.id and s.buyer=me
   where s.buyer=me or p.seller=me or (p.active and nuo_core.contact(p.seller) and public.can_see_author(p.seller))
   order by (s.buyer is not null or p.seller=me) desc,p.created desc limit 100)t),'[]');
 elsif op='buy' then
  select * into item from nuo_core.products where id=k and active for update;
  if not found or item.seller=me or not nuo_core.contact(item.seller) or not public.can_see_author(item.seller)
    or item.price is distinct from (x->>'price')::int then raise exception 'unavailable'; end if;
  insert into nuo_core.sales(product,buyer) values(k,me);
  perform nuo_core.credit(me,-item.price,'Материал',item.seller);
  perform nuo_core.credit(item.seller,item.price,'Продажа материала',me);
 else raise exception 'bad op'; end if;
 return 'true'::jsonb;
end $$;
revoke all on function nuo_core.foundation(text,jsonb) from public,anon;
grant execute on function nuo_core.foundation(text,jsonb) to authenticated;
create function public.nuo_foundation(op text,x jsonb default '{}'::jsonb) returns jsonb language sql security invoker
 set search_path='' as $$select nuo_core.foundation(op,x)$$;
revoke all on function public.nuo_foundation(text,jsonb) from public,anon;
grant execute on function public.nuo_foundation(text,jsonb) to authenticated;
