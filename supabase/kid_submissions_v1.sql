-- GO KIDS HK — event tips sent in by parents and organisers (「報料」).
-- Anyone can submit; nobody can read rows through the public API. Rows wait as 'pending'
-- until the sourcing bot (or an admin) checks them and adds the event to the 活動清單 files.

create table if not exists public.kid_event_submissions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  title text not null check (char_length(btrim(title)) between 2 and 150),
  date_text text not null check (char_length(btrim(date_text)) between 1 and 200),
  url text check (url is null or (char_length(url) <= 500 and url ~* '^https?://')),
  details text check (details is null or char_length(details) <= 1000),
  org_name text check (org_name is null or char_length(org_name) <= 100),
  contact text check (contact is null or char_length(contact) <= 150),
  image_path text check (image_path is null or char_length(image_path) <= 300),
  lang text check (lang is null or lang in ('zh', 'en')),
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'duplicate')),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  reviewed_at timestamptz,
  constraint kid_event_submissions_has_source check (url is not null or image_path is not null)
);

create index if not exists kid_event_submissions_status_idx on public.kid_event_submissions (status, created_at);
create index if not exists kid_event_submissions_visitor_idx on public.kid_event_submissions (visitor_id, created_at);

alter table public.kid_event_submissions enable row level security;

drop policy if exists "kid_event_submissions_insert" on public.kid_event_submissions;
create policy "kid_event_submissions_insert"
  on public.kid_event_submissions
  for insert
  to anon, authenticated
  with check (status = 'pending' and review_note is null and reviewed_at is null);

grant insert (title, date_text, url, details, org_name, contact, image_path, lang, visitor_id)
  on public.kid_event_submissions to anon, authenticated;

-- Flood guard: 5 tips per browser per hour, 300 per day site-wide.
create or replace function public.kid_event_submissions_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.kid_event_submissions
      where visitor_id = new.visitor_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too many submissions, try again later' using errcode = 'P0001';
  end if;
  if (select count(*) from public.kid_event_submissions
      where created_at > now() - interval '1 day') >= 300 then
    raise exception 'submissions are paused, try again later' using errcode = 'P0001';
  end if;
  new.title := btrim(new.title);
  new.date_text := btrim(new.date_text);
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists kid_event_submissions_guard on public.kid_event_submissions;
create trigger kid_event_submissions_guard
  before insert on public.kid_event_submissions
  for each row execute function public.kid_event_submissions_guard();

-- Poster uploads: private bucket, images up to 5 MB. Anyone can upload; nobody can list or read
-- through the public API (the bot reads with the service role, admins through signed URLs).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kid-event-submissions', 'kid-event-submissions', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "kid_event_submissions_upload" on storage.objects;
create policy "kid_event_submissions_upload"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'kid-event-submissions' and (storage.foldername(name))[1] = 'tips');

drop policy if exists "kid_event_submissions_admin_read" on storage.objects;
create policy "kid_event_submissions_admin_read"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'kid-event-submissions' and public.is_kid_admin());

-- Admins: list tips and mark them reviewed.
create or replace function public.get_admin_submissions(p_status text default 'pending', p_limit integer default 100)
returns setof public.kid_event_submissions
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_kid_admin() then
    raise exception 'forbidden: admin access required' using errcode = '42501';
  end if;
  return query
    select * from public.kid_event_submissions
    where p_status is null or p_status = 'all' or status = p_status
    order by created_at desc
    limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$$;

create or replace function public.review_submission(p_id bigint, p_status text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_kid_admin() then
    raise exception 'forbidden: admin access required' using errcode = '42501';
  end if;
  update public.kid_event_submissions
     set status = p_status, review_note = left(p_note, 500), reviewed_at = now()
   where id = p_id;
end;
$$;

revoke all on function public.get_admin_submissions(text, integer) from public, anon;
revoke all on function public.review_submission(bigint, text, text) from public, anon;
grant execute on function public.get_admin_submissions(text, integer) to authenticated;
grant execute on function public.review_submission(bigint, text, text) to authenticated;
