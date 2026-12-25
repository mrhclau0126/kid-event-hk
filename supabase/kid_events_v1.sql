-- Kid Event HK — Supabase Schema v1 (own project kid-event-hk, separate from HKM-ENGINEERING)
-- Security: RLS enabled on all tables, zero anon write access.

create table if not exists public.kid_events_dataset (
  id text primary key default 'main',
  meta jsonb not null default '{}'::jsonb,
  events jsonb not null default '[]'::jsonb,
  synced_at timestamptz not null default now(),
  updated_by text
);

alter table public.kid_events_dataset enable row level security;

drop policy if exists "kid_events_dataset_read_all" on public.kid_events_dataset;
create policy "kid_events_dataset_read_all"
  on public.kid_events_dataset
  for select
  to anon, authenticated
  using (true);

-- No client write policy: only auto-push.mjs (Supabase CLI, database owner) updates the shared event list,
-- so a signed-up visitor cannot overwrite it.
drop policy if exists "kid_events_dataset_write_auth" on public.kid_events_dataset;

create table if not exists public.kid_user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  origin_key text not null default 'tsing-yi',
  origin_custom text not null default '',
  plans jsonb not null default '[]'::jsonb,
  saved_ids jsonb not null default '[]'::jsonb,
  custom_events jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.kid_user_state enable row level security;

drop policy if exists "kid_user_state_own_all" on public.kid_user_state;
create policy "kid_user_state_own_all"
  on public.kid_user_state
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Public aggregate favorite counts per event (no user IDs or PII exposed)
create or replace function public.get_event_favorite_counts()
returns table (event_id text, fav_count bigint)
language sql
security definer
set search_path = public
as $$
  select elem as event_id, count(*)::bigint as fav_count
  from public.kid_user_state,
       lateral jsonb_array_elements_text(saved_ids) as elem
  where elem not like 'gkplace:%'
  group by elem;
$$;

grant execute on function public.get_event_favorite_counts() to anon, authenticated;

notify pgrst, 'reload schema';
