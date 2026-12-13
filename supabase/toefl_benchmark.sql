-- Optional comparison data. No answers, recordings, transcripts, or names collected.
begin;
create table if not exists public.bandon_toefl_form_a_benchmark (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  reading_raw integer not null check (reading_raw between 0 and 50),
  listening_raw integer not null check (listening_raw between 0 and 47),
  writing_build_raw integer not null check (writing_build_raw between 0 and 10),
  submitted_at timestamptz not null default now()
);
alter table public.bandon_toefl_form_a_benchmark enable row level security;
revoke all on public.bandon_toefl_form_a_benchmark from anon, authenticated;
grant insert (reading_raw,listening_raw,writing_build_raw) on public.bandon_toefl_form_a_benchmark to authenticated;
grant delete on public.bandon_toefl_form_a_benchmark to authenticated;
grant select (user_id) on public.bandon_toefl_form_a_benchmark to authenticated;
drop policy if exists bandon_benchmark_own on public.bandon_toefl_form_a_benchmark;
create policy bandon_benchmark_own on public.bandon_toefl_form_a_benchmark for select to authenticated using (user_id=auth.uid());
drop policy if exists bandon_benchmark_add on public.bandon_toefl_form_a_benchmark;
create policy bandon_benchmark_add on public.bandon_toefl_form_a_benchmark for insert to authenticated with check (user_id=auth.uid());
drop policy if exists bandon_benchmark_withdraw on public.bandon_toefl_form_a_benchmark;
create policy bandon_benchmark_withdraw on public.bandon_toefl_form_a_benchmark for delete to authenticated using (user_id=auth.uid());
create or replace function public.bandon_toefl_form_a_average()
returns table (n bigint, reading_pct numeric, listening_pct numeric, writing_build_pct numeric)
language sql stable security definer set search_path = ''
as $$
 select count(*), round(avg(reading_raw)*2,1), round(avg(listening_raw)*100/47,1), round(avg(writing_build_raw)*10,1)
 from public.bandon_toefl_form_a_benchmark
 where submitted_at >= (now() at time zone 'UTC')::date - 89
 having count(*) >= 30
$$;
revoke all on function public.bandon_toefl_form_a_average() from public;
grant execute on function public.bandon_toefl_form_a_average() to anon, authenticated;
commit;
