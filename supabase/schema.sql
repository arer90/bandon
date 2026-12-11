-- BandOn Cloud Sync Schema (Supabase PostgreSQL + Row Level Security)
-- Run this once in Supabase Dashboard -> SQL Editor to enable multi-device login & sync!

create table if not exists public.bandon_user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  exam text not null default 'ielts',
  policy_json jsonb not null default '{}'::jsonb,
  focus_sections jsonb not null default '[]'::jsonb,
  attempts_json jsonb not null default '[]'::jsonb,
  fsrs_memory_json jsonb not null default '{}'::jsonb,
  templates_json jsonb not null default '[]'::jsonb,
  spoken_logs_json jsonb not null default '[]'::jsonb,
  streak_days integer not null default 1,
  last_study_date date not null default current_date,
  updated_at timestamptz not null default now()
);

alter table public.bandon_user_state enable row level security;

drop policy if exists "Users read own bandon state" on public.bandon_user_state;
create policy "Users read own bandon state"
  on public.bandon_user_state
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own bandon state" on public.bandon_user_state;
create policy "Users insert own bandon state"
  on public.bandon_user_state
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own bandon state" on public.bandon_user_state;
create policy "Users update own bandon state"
  on public.bandon_user_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
