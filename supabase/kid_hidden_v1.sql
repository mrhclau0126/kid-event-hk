-- GO KIDS HK — 「我不感興趣」: events a signed-in parent has hidden, kept per account.
-- Lives on kid_user_state, so the existing own-row RLS policy already covers it.
alter table public.kid_user_state
  add column if not exists hidden_ids jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
