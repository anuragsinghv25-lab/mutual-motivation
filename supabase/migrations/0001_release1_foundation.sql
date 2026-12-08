-- tiny steps · Release 1 · foundation
-- Run this once in Supabase → SQL Editor. Safe to re-run.
--
-- The two logins (no real email or phone needed):
--   neha@example.com    → her side (pink)
--   anurag@example.com  → his side (blue)
-- example.com is a reserved domain, so nothing ever gets mailed anywhere.

-- ───────────────────────── helpers ─────────────────────────

create or replace function public.ist_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- ───────────────────────── tables ─────────────────────────

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  side         text not null unique check (side in ('her', 'him')),
  display_name text not null,
  onboarded    boolean not null default false,
  created_at   timestamptz not null default now()
);

-- One row for the couple. Tracking is always both ways, so it lives here.
create table if not exists public.couple_settings (
  id         int primary key default 1 check (id = 1),
  tracking   boolean not null default true,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);
insert into public.couple_settings (id) values (1) on conflict do nothing;

create table if not exists public.tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day        date not null default public.ist_today(),
  text       text not null check (char_length(text) between 1 and 200),
  done       boolean not null default false,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists tasks_user_day on public.tasks (user_id, day);

create table if not exists public.checkins (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day        date not null default public.ist_today(),
  energy     smallint not null check (energy between 0 and 4),
  line       text check (char_length(line) <= 300),
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create table if not exists public.focus_sessions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day             date not null default public.ist_today(),
  minutes         int not null check (minutes between 1 and 300),
  planned_minutes int,
  with_partner    boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists focus_user_day on public.focus_sessions (user_id, day);

create table if not exists public.cheers (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null default 'heart',
  ref_id     uuid,
  created_at timestamptz not null default now()
);

-- "Seen" receipts: when one of you opens the other's day, the owner sees it.
create table if not exists public.seen (
  viewer  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  owner   uuid not null references public.profiles (id) on delete cascade,
  section text not null default 'day',
  seen_at timestamptz not null default now(),
  primary key (viewer, owner, section)
);

-- ───────────────────────── who is who ─────────────────────────

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;

create or replace function public.tracking_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select tracking from public.couple_settings where id = 1), false)
$$;

-- New login → profile, based on the agreed emails.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email = 'neha@example.com' then
    insert into public.profiles (id, side, display_name) values (new.id, 'her', 'Neha') on conflict do nothing;
  elsif new.email = 'anurag@example.com' then
    insert into public.profiles (id, side, display_name) values (new.id, 'him', 'Anurag') on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- In case the users were created before this script ran.
insert into public.profiles (id, side, display_name)
  select id, 'her', 'Neha' from auth.users where email = 'neha@example.com'
  on conflict do nothing;
insert into public.profiles (id, side, display_name)
  select id, 'him', 'Anurag' from auth.users where email = 'anurag@example.com'
  on conflict do nothing;

-- Keep-alive for the free plan (called daily by Vercel Cron).
create or replace function public.ping() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.profiles
$$;
grant execute on function public.ping() to anon, authenticated;

-- ───────────────────────── row level security ─────────────────────────

alter table public.profiles        enable row level security;
alter table public.couple_settings enable row level security;
alter table public.tasks           enable row level security;
alter table public.checkins        enable row level security;
alter table public.focus_sessions  enable row level security;
alter table public.cheers          enable row level security;
alter table public.seen            enable row level security;

-- profiles
drop policy if exists "members read profiles" on public.profiles;
create policy "members read profiles" on public.profiles
  for select to authenticated using (public.is_member());
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- couple settings
drop policy if exists "members read settings" on public.couple_settings;
create policy "members read settings" on public.couple_settings
  for select to authenticated using (public.is_member());
drop policy if exists "members change settings" on public.couple_settings;
create policy "members change settings" on public.couple_settings
  for update to authenticated using (public.is_member()) with check (public.is_member());

-- tasks: yours fully; partner's readable while tracking is on
drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "partner tasks when tracking" on public.tasks;
create policy "partner tasks when tracking" on public.tasks
  for select to authenticated using (public.is_member() and public.tracking_on());

-- check-ins: private ones never leave their owner
drop policy if exists "own checkins" on public.checkins;
create policy "own checkins" on public.checkins
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "partner checkins when tracking" on public.checkins;
create policy "partner checkins when tracking" on public.checkins
  for select to authenticated using (public.is_member() and public.tracking_on() and not is_private);

-- focus sessions
drop policy if exists "own focus" on public.focus_sessions;
create policy "own focus" on public.focus_sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "partner focus when tracking" on public.focus_sessions;
create policy "partner focus when tracking" on public.focus_sessions
  for select to authenticated using (public.is_member() and public.tracking_on());

-- cheers
drop policy if exists "send cheers" on public.cheers;
create policy "send cheers" on public.cheers
  for insert to authenticated with check (from_user = auth.uid() and public.is_member());
drop policy if exists "read own cheers" on public.cheers;
create policy "read own cheers" on public.cheers
  for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());
drop policy if exists "undo own cheers" on public.cheers;
create policy "undo own cheers" on public.cheers
  for delete to authenticated using (from_user = auth.uid());

-- seen receipts
drop policy if exists "write own seen" on public.seen;
create policy "write own seen" on public.seen
  for all to authenticated using (viewer = auth.uid()) with check (viewer = auth.uid() and public.is_member());
drop policy if exists "owner reads seen" on public.seen;
create policy "owner reads seen" on public.seen
  for select to authenticated using (owner = auth.uid());

-- ───────────────────────── realtime ─────────────────────────

do $$
declare t text;
begin
  foreach t in array array['tasks','checkins','focus_sessions','cheers','seen','couple_settings'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;
