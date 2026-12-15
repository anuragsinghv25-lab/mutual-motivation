-- Release 5: phone notifications (web push).
-- Safe to run more than once.

-- One row per phone/browser that said "Allow". Only the server writes these.
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  device     text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists push_subs_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "see my devices" on public.push_subscriptions;
create policy "see my devices" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists "remove my devices" on public.push_subscriptions;
create policy "remove my devices" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- What each person wants to be notified about. Everyone controls only their own row.
create table if not exists public.notify_settings (
  user_id    uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  nudges     boolean not null default true,   -- "thinking of you"
  sharing    boolean not null default true,   -- share-progress offers
  questions  boolean not null default true,   -- new question / partner answered
  letters    boolean not null default true,   -- new letter / your letter was opened
  daily      boolean not null default false,  -- one gentle evening reminder
  quiet      boolean not null default true,   -- nothing between 11 pm and 7 am
  updated_at timestamptz not null default now()
);
alter table public.notify_settings enable row level security;
drop policy if exists "my settings" on public.notify_settings;
create policy "my settings" on public.notify_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- What was sent, so nothing is sent twice and nobody can spam. Server only.
create table if not exists public.push_log (
  id        uuid primary key default gen_random_uuid(),
  from_user uuid references public.profiles (id) on delete cascade,
  to_user   uuid not null references public.profiles (id) on delete cascade,
  kind      text not null,
  ref       text not null,
  sent      int not null default 0,
  created_at timestamptz not null default now(),
  unique (to_user, kind, ref)
);
alter table public.push_log enable row level security;
-- no policies: only the server (service role) reads or writes it
