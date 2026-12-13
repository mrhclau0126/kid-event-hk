-- GO KIDS HK: member email reminders (opt-in only).
-- Members switch these on themselves in 會員帳號; every email carries a one-tap unsubscribe link.

create table if not exists public.kid_mail_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  digest boolean not null default false,        -- Thursday weekend picks
  deadline boolean not null default false,      -- saved events: booking closes soon
  area text not null default 'all',             -- all | hk | kln | nt
  age text not null default 'all',              -- all | 學前 | 幼稚園 | 小學
  token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.kid_mail_prefs enable row level security;

drop policy if exists "kid_mail_prefs_own_all" on public.kid_mail_prefs;
create policy "kid_mail_prefs_own_all"
  on public.kid_mail_prefs
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Holds the hash of the sender job's secret. No policies: nobody reads it through the API.
create table if not exists public.kid_mail_job (
  k text primary key,
  secret_hash text not null
);
alter table public.kid_mail_job enable row level security;

-- One-tap unsubscribe from an email link. No sign-in needed; the token is the proof.
create or replace function public.kid_mail_unsubscribe(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  update public.kid_mail_prefs
     set digest = false, deadline = false, updated_at = now()
   where token = p_token;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

grant execute on function public.kid_mail_unsubscribe(uuid) to anon, authenticated;

-- The sender job (Python on the office PC) reads who opted in. It proves itself with a secret
-- whose sha256 sits in kid_mail_job; without it the function returns nothing.
create or replace function public.kid_mail_export(p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  ok boolean;
  out jsonb;
begin
  select exists (
    select 1 from public.kid_mail_job
     where k = 'sender'
       and secret_hash = encode(digest(p_secret, 'sha256'), 'hex')
  ) into ok;
  if not ok then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'email', u.email,
           'digest', p.digest,
           'deadline', p.deadline,
           'area', p.area,
           'age', p.age,
           'token', p.token,
           'saved', coalesce(s.saved_ids, '[]'::jsonb)
         )), '[]'::jsonb)
    into out
    from public.kid_mail_prefs p
    join auth.users u on u.id = p.user_id
    left join public.kid_user_state s on s.user_id = p.user_id
   where (p.digest or p.deadline)
     and u.email is not null
     and u.email_confirmed_at is not null;
  return out;
end;
$$;

revoke all on function public.kid_mail_export(text) from public;
grant execute on function public.kid_mail_export(text) to anon;

notify pgrst, 'reload schema';
