-- One-time setup for the public feedback form.
-- Visitors may submit, but the public API cannot read, update, or delete feedback.

create table public.creatorgear_public_feedback (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(btrim(message)) between 10 and 2000),
  page_path text not null default '/' check (
    char_length(page_path) <= 300 and left(page_path, 1) = '/'
  ),
  created_at timestamptz not null default now()
);

alter table public.creatorgear_public_feedback enable row level security;

revoke all privileges on table public.creatorgear_public_feedback from public, anon, authenticated;
grant insert (message, page_path) on table public.creatorgear_public_feedback to anon, authenticated;

create policy creatorgear_public_feedback_insert
  on public.creatorgear_public_feedback
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(message)) between 10 and 2000
    and char_length(page_path) <= 300
    and left(page_path, 1) = '/'
  );
