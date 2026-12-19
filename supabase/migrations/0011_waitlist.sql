-- Waitlist for when the beta is full. Server writes it; only the owner reads it
-- (Supabase → Table Editor → waitlist). Safe to run more than once.
create table if not exists public.waitlist (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 60),
  email      text check (email is null or (char_length(email) <= 120 and email like '%_@_%.__%')),
  goal       text check (char_length(goal) <= 300),
  status     text not null default 'waiting' check (status in ('waiting', 'invited', 'joined')),
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_email_unique on public.waitlist (lower(email)) where email is not null;
alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;
