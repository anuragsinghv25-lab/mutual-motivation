-- tiny steps · Release 1 · foundation
-- Run this once in Supabase → SQL Editor. Safe to re-run.
--
-- The two logins (no real email or phone needed):
--   neha@example.com    → her side (pink)
--   anurag@example.com  → his side (blue)
-- example.com is a reserved domain, so nothing ever gets mailed anywhere.
-- You do NOT create these users yourself: each person sets their own PIN the
-- first time they open the app (see src/app/api/auth/*), so nobody knows the other's PIN.

-- ───────────────────────── helpers ─────────────────────────

create or replace function public.ist_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- ───────────────────────── tables ─────────────────────────

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  side         text not null unique check (side in ('her', 'him')),
  display_name text not null,
  onboarded    boolean not null default false,
  pin_set      boolean not null default false, -- true once the person has chosen their own PIN
  created_at   timestamptz not null default now()
);
alter table public.profiles add column if not exists pin_set boolean not null default false;
alter table public.profiles drop column if exists must_set_pin;

-- Recovery codes for a forgotten PIN. Only a hash is stored, and only the
-- server (service role) can read it: RLS is on with no policies.
create table if not exists public.recovery_codes (
  side       text primary key check (side in ('her', 'him')),
  code_hash  text not null,
  created_at timestamptz not null default now()
);
alter table public.recovery_codes enable row level security;
revoke all on public.recovery_codes from anon, authenticated;

-- Sharing: progress is private by default.
-- One taps "Share progress" → the other taps "Share for 24h" → BOTH see each other for 24 hours.
-- (requester = who offered to share, owner = who was asked to accept)
create table if not exists public.access_requests (
  id         uuid primary key default gen_random_uuid(),
  requester  uuid not null references public.profiles (id) on delete cascade,
  owner      uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'revoked', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  expires_at timestamptz,
  check (requester <> owner)
);
-- at most one open request in each direction
create unique index if not exists one_pending_request
  on public.access_requests (requester, owner) where status = 'pending';

-- Older draft of this script used a couple-wide tracking switch; remove it if present.
drop table if exists public.couple_settings cascade;
drop function if exists public.tracking_on() cascade;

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

-- Is there an accepted, unexpired share between me and this person? (always mutual)
create or replace function public.can_view(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.access_requests
    where status = 'approved' and expires_at > now()
      and ((requester = auth.uid() and owner = target) or (requester = target and owner = auth.uid()))
  )
$$;

-- Offer to share. If the other person already offered, this accepts theirs instead.
create or replace function public.request_access() returns uuid
language plpgsql security definer set search_path = public as $$
declare partner uuid; rid uuid;
begin
  select id into partner from public.profiles where id <> auth.uid() limit 1;
  if partner is null or not public.is_member() then raise exception 'not allowed'; end if;

  select id into rid from public.access_requests where requester = partner and owner = auth.uid() and status = 'pending';
  if rid is not null then
    update public.access_requests
       set status = 'approved', decided_at = now(), expires_at = now() + interval '24 hours'
     where id = rid;
    return rid;
  end if;

  select id into rid from public.access_requests where requester = auth.uid() and owner = partner and status = 'pending';
  if rid is null then
    insert into public.access_requests (requester, owner) values (auth.uid(), partner) returning id into rid;
  end if;
  return rid;
end $$;

-- The other person answers. Accepting always means exactly 24 hours, set by the server.
create or replace function public.respond_access(request_id uuid, allow boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.access_requests
     set status = case when allow then 'approved' else 'declined' end,
         decided_at = now(),
         expires_at = case when allow then now() + interval '24 hours' else null end
   where id = request_id and owner = auth.uid() and status = 'pending';
end $$;

-- Either person can stop sharing early; it stops for both.
create or replace function public.revoke_access() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.access_requests set status = 'revoked', expires_at = now()
   where (owner = auth.uid() or requester = auth.uid()) and status = 'approved' and expires_at > now();
end $$;

-- Take back an offer that hasn't been accepted yet.
create or replace function public.cancel_request() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.access_requests set status = 'cancelled', decided_at = now()
   where requester = auth.uid() and status = 'pending';
end $$;

grant execute on function public.request_access(), public.respond_access(uuid, boolean),
  public.revoke_access(), public.cancel_request() to authenticated;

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

-- ───────────────────────── PIN safety net ─────────────────────────
-- If someone forgets BOTH their PIN and their recovery code, the Supabase owner
-- creates a one-time reset code in the SQL Editor:
--     select public.issue_reset('her');   -- or 'him'
-- It works once, for 30 minutes. The person types it in the app and chooses a
-- new PIN. No data is touched, and the owner never learns the new PIN.
-- Every PIN event is logged and shown to the account's own person in the app.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.reset_tokens (
  side       text primary key check (side in ('her', 'him')),
  token_hash text not null,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
alter table public.reset_tokens enable row level security;
revoke all on public.reset_tokens from anon, authenticated;

-- Failed-attempt counter for recovery/reset codes (5 tries per 15 minutes).
create table if not exists public.auth_throttle (
  side         text not null check (side in ('her', 'him')),
  kind         text not null,
  failures     int not null default 0,
  window_start timestamptz not null default now(),
  primary key (side, kind)
);
alter table public.auth_throttle enable row level security;
revoke all on public.auth_throttle from anon, authenticated;

create table if not exists public.security_events (
  id         bigint generated always as identity primary key,
  side       text not null check (side in ('her', 'him')),
  kind       text not null check (kind in ('pin_set', 'pin_changed', 'pin_recovered', 'pin_owner_reset', 'reset_code_issued')),
  created_at timestamptz not null default now()
);
alter table public.security_events enable row level security;
revoke insert, update, delete on public.security_events from anon, authenticated;
drop policy if exists "see my own security events" on public.security_events;
create policy "see my own security events" on public.security_events
  for select to authenticated using (side = (select p.side from public.profiles p where p.id = auth.uid()));

-- Owner-only: create a one-time reset code. Not callable from the app at all.
create or replace function public.issue_reset(p_side text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  raw text := '';
  bytes bytea := extensions.gen_random_bytes(16);
  i int;
begin
  if p_side not in ('her', 'him') then raise exception 'side must be her or him'; end if;
  for i in 0..15 loop
    raw := raw || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
  end loop;
  insert into public.reset_tokens (side, token_hash, expires_at, used_at, created_at)
  values (p_side, encode(extensions.digest('tiny-steps-reset:' || raw, 'sha256'), 'hex'), now() + interval '30 minutes', null, now())
  on conflict (side) do update
    set token_hash = excluded.token_hash, expires_at = excluded.expires_at, used_at = null, created_at = now();
  insert into public.security_events (side, kind) values (p_side, 'reset_code_issued');
  return substr(raw, 1, 4) || '-' || substr(raw, 5, 4) || '-' || substr(raw, 9, 4) || '-' || substr(raw, 13, 4);
end $$;
revoke execute on function public.issue_reset(text) from public, anon, authenticated;

-- Called by the app after "Change my PIN" so the change shows in the log.
create or replace function public.log_pin_changed() returns void
language sql security definer set search_path = public as $$
  insert into public.security_events (side, kind)
  select side, 'pin_changed' from public.profiles where id = auth.uid()
$$;
revoke execute on function public.log_pin_changed() from public, anon;
grant execute on function public.log_pin_changed() to authenticated;

-- Keep-alive for the free plan (called daily by Vercel Cron).
create or replace function public.ping() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.profiles
$$;
grant execute on function public.ping() to anon, authenticated;

-- ───────────────────────── row level security ─────────────────────────

alter table public.profiles        enable row level security;
alter table public.access_requests enable row level security;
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
-- the app may only change the "seen the intro" flag; side and pin_set are server-managed
revoke update on public.profiles from authenticated;
grant update (onboarded) on public.profiles to authenticated;

-- access requests: both people can see requests that involve them; changes go through the functions above
drop policy if exists "read own requests" on public.access_requests;
create policy "read own requests" on public.access_requests
  for select to authenticated using (requester = auth.uid() or owner = auth.uid());

-- tasks: yours fully; the other person's only during an approved 24h window
drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "partner tasks when tracking" on public.tasks;
drop policy if exists "partner tasks with access" on public.tasks;
create policy "partner tasks with access" on public.tasks
  for select to authenticated using (public.can_view(user_id));

-- check-ins: private ones never leave their owner
drop policy if exists "own checkins" on public.checkins;
create policy "own checkins" on public.checkins
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "partner checkins when tracking" on public.checkins;
drop policy if exists "partner checkins with access" on public.checkins;
create policy "partner checkins with access" on public.checkins
  for select to authenticated using (public.can_view(user_id) and not is_private);

-- focus sessions
drop policy if exists "own focus" on public.focus_sessions;
create policy "own focus" on public.focus_sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "partner focus when tracking" on public.focus_sessions;
drop policy if exists "partner focus with access" on public.focus_sessions;
create policy "partner focus with access" on public.focus_sessions
  for select to authenticated using (public.can_view(user_id));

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
  for all to authenticated using (viewer = auth.uid()) with check (viewer = auth.uid() and public.can_view(owner));
drop policy if exists "owner reads seen" on public.seen;
create policy "owner reads seen" on public.seen
  for select to authenticated using (owner = auth.uid());

-- ───────────────────────── realtime ─────────────────────────

do $$
declare t text;
begin
  foreach t in array array['tasks','checkins','focus_sessions','cheers','seen','access_requests'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;
