create or replace function public.protect_profile_flags() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.verified := old.verified;
    new.banned := old.banned;
    new.id := old.id;
  end if;
  return new;
end $$;
revoke all on function public.protect_profile_flags() from public, anon, authenticated;
create trigger profiles_protect_flags before update on public.profiles for each row execute function public.protect_profile_flags();
alter policy c_sel on public.comments using (exists (select 1 from public.posts p where p.id = comments.post_id));
