-- Nuo: restrict push subscription ownership.
-- Apply after push_notifications.sql. Safe to rerun.
create or replace function public.drop_push(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  delete from public.push_subs
  where endpoint = p_endpoint and user_id = auth.uid();
end;
$$;
revoke all on function public.drop_push(text) from public, anon, authenticated;
grant execute on function public.drop_push(text) to authenticated;

-- Prevent a different signed-in account from taking ownership of an endpoint.
create or replace function public.save_push(
  p_endpoint text, p_p256dh text, p_auth text,
  p_prefs jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then
    raise exception 'Invalid push endpoint';
  end if;
  if length(p_p256dh) not between 20 and 512
     or length(p_auth) not between 8 and 512 then
    raise exception 'Invalid push keys';
  end if;
  insert into public.push_subs(endpoint, user_id, p256dh, auth, prefs)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(p_prefs, '{}'::jsonb))
  on conflict (endpoint) do update
  set p256dh = excluded.p256dh, auth = excluded.auth, prefs = excluded.prefs
  where push_subs.user_id = auth.uid();
  if not found then
    raise exception 'Subscription belongs to another account' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.save_push(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.save_push(text,text,text,jsonb) to authenticated;
