-- GO KIDS HK — anonymous browse volume (page views) for the admin console.
-- Visitors get a random id kept in their browser; no IP, name or email is stored.

create table if not exists public.kid_page_views (
  id bigint generated always as identity primary key,
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  view text not null check (char_length(view) between 1 and 32),
  event_id text check (event_id is null or char_length(event_id) <= 200),
  is_mobile boolean,
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 120),
  created_at timestamptz not null default now()
);

create index if not exists kid_page_views_created_at_idx on public.kid_page_views (created_at);

alter table public.kid_page_views enable row level security;

-- Anyone can add a view; nobody can read rows directly (admins read totals through the RPC below).
drop policy if exists "kid_page_views_insert" on public.kid_page_views;
create policy "kid_page_views_insert"
  on public.kid_page_views
  for insert
  to anon, authenticated
  with check (created_at > now() - interval '5 minutes');

grant insert on public.kid_page_views to anon, authenticated;

create or replace function public.get_admin_traffic(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 30), 180));
  v_today date := (now() at time zone 'Asia/Hong_Kong')::date;
  v_result jsonb;
begin
  if not public.is_kid_admin() then
    raise exception 'forbidden: admin access required' using errcode = '42501';
  end if;

  with pv as (
    select *, (created_at at time zone 'Asia/Hong_Kong')::date as day
    from public.kid_page_views
    where created_at >= ((v_today - (v_days - 1))::timestamp at time zone 'Asia/Hong_Kong')
  )
  select jsonb_build_object(
    'days', v_days,
    'today', v_today,
    'totals', jsonb_build_object(
      'today_views', (select count(*) from pv where day = v_today),
      'today_visitors', (select count(distinct visitor_id) from pv where day = v_today),
      'week_visitors', (select count(distinct visitor_id) from pv where day > v_today - 7),
      'period_views', (select count(*) from pv),
      'period_visitors', (select count(distinct visitor_id) from pv),
      'mobile_share', (select round(100.0 * count(*) filter (where is_mobile) / nullif(count(*), 0)) from pv)
    ),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'views', coalesce(x.views, 0), 'visitors', coalesce(x.visitors, 0)) order by d.day desc)
      from generate_series(v_today - (v_days - 1), v_today, interval '1 day') as d(day)
      left join (
        select day, count(*) as views, count(distinct visitor_id) as visitors from pv group by day
      ) x on x.day = d.day::date
    ), '[]'::jsonb),
    'pages', coalesce((
      select jsonb_agg(jsonb_build_object('view', view, 'views', n) order by n desc)
      from (select view, count(*) as n from pv group by view) p
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('event_id', event_id, 'opens', n, 'visitors', v) order by n desc)
      from (
        select event_id, count(*) as n, count(distinct visitor_id) as v
        from pv where view = 'event' and event_id is not null
        group by event_id order by n desc limit 20
      ) e
    ), '[]'::jsonb),
    'referrers', coalesce((
      select jsonb_agg(jsonb_build_object('host', host, 'views', n) order by n desc)
      from (
        select coalesce(nullif(referrer_host, ''), '直接開啟') as host, count(*) as n
        from pv where view = 'open' group by 1 order by n desc limit 10
      ) r
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_admin_traffic(integer) from public, anon;
grant execute on function public.get_admin_traffic(integer) to authenticated;
