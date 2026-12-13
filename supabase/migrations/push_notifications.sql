create extension if not exists pg_net with schema extensions;
create table if not exists public.push_subs(endpoint text primary key, user_id uuid not null references auth.users(id) on delete cascade, p256dh text not null, auth text not null, prefs jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create index if not exists push_subs_user_idx on public.push_subs(user_id);
alter table public.push_subs enable row level security;
create policy push_subs_own_select on public.push_subs for select to authenticated using (user_id = auth.uid());
create policy push_subs_own_delete on public.push_subs for delete to authenticated using (user_id = auth.uid());
create table if not exists public.push_config(id int primary key default 1 check (id = 1), hook_secret text not null default encode(extensions.gen_random_bytes(24), 'hex'), vapid_public text, vapid_private text);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
insert into public.push_config default values on conflict (id) do nothing;
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_prefs jsonb default '{}'::jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'bad endpoint'; end if;
  insert into push_subs(endpoint, user_id, p256dh, auth, prefs) values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(p_prefs, '{}'::jsonb))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, prefs = excluded.prefs;
end $$;
create or replace function public.drop_push(p_endpoint text) returns void language sql security definer set search_path = public as $$ delete from push_subs where endpoint = p_endpoint; $$;
revoke all on function public.save_push(text, text, text, jsonb) from public, anon;
grant execute on function public.save_push(text, text, text, jsonb) to authenticated;
grant execute on function public.drop_push(text) to anon, authenticated;
create or replace function public.push_hook() returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare s text;
begin
  if not exists (select 1 from push_subs) then return new; end if;
  select hook_secret into s from push_config where id = 1;
  perform net.http_post(url := 'https://yjrzzknvacjgakevlpcv.supabase.co/functions/v1/push', body := jsonb_build_object('table', TG_TABLE_NAME, 'record', to_jsonb(new)), headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', s), timeout_milliseconds := 5000);
  return new;
exception when others then return new;
end $$;
revoke all on function public.push_hook() from public, anon, authenticated;
create trigger push_on_notification after insert on public.notifications for each row execute function public.push_hook();
create trigger push_on_message after insert on public.messages for each row execute function public.push_hook();
