-- GO KIDS HK — how many parents marked each event 「我不感興趣」 (counts only, no user ids).
-- The carousels use it to push widely-skipped events towards the end.
create or replace function public.get_event_hidden_counts()
returns table (event_id text, hidden_count bigint)
language sql
security definer
set search_path = public
as $$
  select elem as event_id, count(*)::bigint as hidden_count
  from public.kid_user_state,
       lateral jsonb_array_elements_text(hidden_ids) as elem
  group by elem;
$$;

grant execute on function public.get_event_hidden_counts() to anon, authenticated;

notify pgrst, 'reload schema';
