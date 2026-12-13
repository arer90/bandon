-- Optional gated review schedules. Install only after configuring Supabase Auth.
-- No checkout is created: only an operator or a trusted future billing backend
-- may write the grant. NEVER expose a service-role key to the browser.
begin;
create table if not exists public.bandon_plan_grants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('pro')),
  expires_at timestamptz not null
);
alter table public.bandon_plan_grants enable row level security;
revoke all on public.bandon_plan_grants from anon, authenticated;
grant select (user_id,plan,expires_at) on public.bandon_plan_grants to authenticated;
drop policy if exists bandon_read_own_plan_grant on public.bandon_plan_grants;
create policy bandon_read_own_plan_grant on public.bandon_plan_grants
  for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.bandon_pro_review_schedule (
  user_id uuid primary key references auth.users(id) on delete cascade,
  focus text not null check (focus in ('reading','listening','writing','speaking')),
  minutes integer not null check(minutes in (10,20,30)),
  start_date date not null,
  days integer not null check(days=7)
);
alter table public.bandon_pro_review_schedule enable row level security;
revoke all on public.bandon_pro_review_schedule from anon, authenticated;
grant select, insert, update, delete on public.bandon_pro_review_schedule to authenticated;
drop policy if exists bandon_read_own_pro_schedule on public.bandon_pro_review_schedule;
create policy bandon_read_own_pro_schedule on public.bandon_pro_review_schedule
  for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists bandon_create_own_pro_schedule on public.bandon_pro_review_schedule;
create policy bandon_create_own_pro_schedule on public.bandon_pro_review_schedule for insert to authenticated
  with check ((select auth.uid())=user_id and exists(
    select 1 from public.bandon_plan_grants g
    where g.user_id=(select auth.uid()) and g.plan='pro' and g.expires_at > now()));
drop policy if exists bandon_update_own_pro_schedule on public.bandon_pro_review_schedule;
create policy bandon_update_own_pro_schedule on public.bandon_pro_review_schedule for update to authenticated
  using ((select auth.uid())=user_id and exists(
    select 1 from public.bandon_plan_grants g
    where g.user_id=(select auth.uid()) and g.plan='pro' and g.expires_at > now()))
  with check ((select auth.uid())=user_id and exists(
    select 1 from public.bandon_plan_grants g
    where g.user_id=(select auth.uid()) and g.plan='pro' and g.expires_at > now()));
drop policy if exists bandon_delete_own_pro_schedule on public.bandon_pro_review_schedule;
-- Even an expired account may remove its own saved schedule.
create policy bandon_delete_own_pro_schedule on public.bandon_pro_review_schedule
  for delete to authenticated using ((select auth.uid())=user_id);
commit;
