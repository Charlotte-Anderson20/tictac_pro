-- Run this file in Supabase Dashboard → SQL Editor.
-- Auth users are managed by Supabase Auth. Each player can only read/write their own matches.

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('local', 'computer')),
  result text not null check (result in ('win', 'loss', 'draw')),
  player_symbol text not null check (player_symbol in ('X', 'O')),
  opponent text not null,
  moves jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists matches_user_created_idx
  on public.matches (user_id, created_at desc);

alter table public.matches enable row level security;

drop policy if exists "Players can view their own matches" on public.matches;
create policy "Players can view their own matches"
  on public.matches for select using (auth.uid() = user_id);

drop policy if exists "Players can insert their own matches" on public.matches;
create policy "Players can insert their own matches"
  on public.matches for insert with check (auth.uid() = user_id);

-- No update/delete policies are needed: match records are immutable from the app.
