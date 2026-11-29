-- GO KIDS HK — Private Admin CRM & Import History Schema v2
-- Strict admin-only access via email allowlist (zero public or regular-member access to PII)

create table if not exists public.kid_admin_users (
  email text primary key,
  role text not null default 'owner',
  created_at timestamptz not null default now()
);

alter table public.kid_admin_users enable row level security;
-- No anon or regular user policies on kid_admin_users

insert into public.kid_admin_users (email, role) values
  ('ecshop0204@gmail.com', 'owner'),
  ('hkgokids@gmail.com', 'admin'),
  ('hkgohkids@gmail.com', 'admin')
on conflict (email) do nothing;

create or replace function public.is_kid_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.kid_admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

grant execute on function public.is_kid_admin() to authenticated;

create table if not exists public.kid_import_history (
  id bigserial primary key,
  synced_at timestamptz not null default now(),
  updated_by text not null default 'auto-push',
  total_events integer not null default 0,
  window_start text,
  window_end text,
  source_files jsonb not null default '[]'::jsonb,
  updated_note text,
  dataset_hash text
);

alter table public.kid_import_history enable row level security;

drop policy if exists "kid_import_history_admin_read" on public.kid_import_history;
create policy "kid_import_history_admin_read"
  on public.kid_import_history
  for select
  to authenticated
  using (public.is_kid_admin());

create table if not exists public.kid_crm_notes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tags text[] not null default '{}',
  note text not null default '',
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.kid_crm_notes enable row level security;

drop policy if exists "kid_crm_notes_admin_all" on public.kid_crm_notes;
create policy "kid_crm_notes_admin_all"
  on public.kid_crm_notes
  for all
  to authenticated
  using (public.is_kid_admin())
  with check (public.is_kid_admin());

-- Single admin-only CRM + Import History snapshot RPC
create or replace function public.get_admin_crm_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_members jsonb;
  v_imports jsonb;
  v_popular jsonb;
  v_dataset jsonb;
begin
  if not public.is_kid_admin() then
    raise exception 'forbidden: admin access required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(m) order by m.created_at desc), '[]'::jsonb)
  into v_members
  from (
    select
      u.id as user_id,
      u.email,
      coalesce(u.raw_app_meta_data ->> 'provider', 'email') as provider,
      u.created_at,
      u.last_sign_in_at,
      u.email_confirmed_at,
      coalesce(s.origin_key, 'none') as origin_key,
      coalesce(s.origin_custom, '') as origin_custom,
      coalesce(jsonb_array_length(s.saved_ids), 0) as saved_count,
      coalesce(jsonb_array_length(s.plans), 0) as plans_count,
      coalesce(jsonb_array_length(s.custom_events), 0) as custom_events_count,
      coalesce(s.saved_ids, '[]'::jsonb) as saved_ids,
      coalesce(s.custom_events, '[]'::jsonb) as custom_events,
      s.updated_at as state_updated_at,
      coalesce(n.tags, '{}'::text[]) as crm_tags,
      coalesce(n.note, '') as crm_note
    from auth.users u
    left join public.kid_user_state s on s.user_id = u.id
    left join public.kid_crm_notes n on n.user_id = u.id
  ) m;

  select coalesce(jsonb_agg(row_to_json(h) order by h.synced_at desc), '[]'::jsonb)
  into v_imports
  from (
    select id, synced_at, updated_by, total_events, window_start, window_end, source_files, updated_note, dataset_hash
    from public.kid_import_history
    order by synced_at desc
    limit 60
  ) h;

  select coalesce(jsonb_agg(row_to_json(p) order by p.fav_count desc), '[]'::jsonb)
  into v_popular
  from (
    select event_id, fav_count
    from public.get_event_favorite_counts()
    order by fav_count desc
    limit 30
  ) p;

  select jsonb_build_object(
    'synced_at', synced_at,
    'updated_by', updated_by,
    'total_events', coalesce(jsonb_array_length(events), 0),
    'meta', meta
  )
  into v_dataset
  from public.kid_events_dataset
  where id = 'main';

  return jsonb_build_object(
    'members', v_members,
    'imports', v_imports,
    'popular', v_popular,
    'dataset', coalesce(v_dataset, '{}'::jsonb)
  );
end;
$$;

grant execute on function public.get_admin_crm_snapshot() to authenticated;

-- Backfill initial import history row from current kid_events_dataset if table is empty
insert into public.kid_import_history (synced_at, updated_by, total_events, window_start, window_end, source_files, updated_note)
select
  d.synced_at,
  coalesce(d.updated_by, 'auto-push'),
  coalesce(jsonb_array_length(d.events), 0),
  d.meta ->> 'windowStart',
  d.meta ->> 'windowEnd',
  coalesce(d.meta -> 'files', '[]'::jsonb),
  d.meta ->> 'updated'
from public.kid_events_dataset d
where d.id = 'main'
  and not exists (select 1 from public.kid_import_history);

notify pgrst, 'reload schema';
