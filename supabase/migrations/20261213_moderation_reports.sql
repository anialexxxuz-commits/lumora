-- Nuo moderation reports: authenticated submissions only.
-- Reports are private; moderation access should be implemented through a separate
-- trusted server-side role, not through client-side SELECT grants.
create table if not exists public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','profile','message')),
  target_id text not null check (length(target_id) between 1 and 128),
  reason text not null check (reason in ('spam','harassment','hate','violence','other')),
  details text not null default '' check (length(details) <= 2000),
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists moderation_reports_status_created_idx
on public.moderation_reports(status, created_at desc);
create index if not exists moderation_reports_reporter_created_idx
on public.moderation_reports(reporter_id, created_at desc);
alter table public.moderation_reports enable row level security;
revoke all on public.moderation_reports from anon, authenticated;
-- Explicit policy protects inserts, even if table privileges change later.
drop policy if exists moderation_reports_own_insert on public.moderation_reports;
create policy moderation_reports_own_insert on public.moderation_reports
for insert to authenticated with check (reporter_id = auth.uid() and status = 'pending');
grant insert (reporter_id, target_type, target_id, reason, details)
on public.moderation_reports to authenticated;
-- Do not grant SELECT/UPDATE/DELETE to clients.
