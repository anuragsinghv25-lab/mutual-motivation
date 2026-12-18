-- Release 9: real accounts and companions.
--  • Anyone can join: Google sign-in, or @username + PIN.
--  • Two people become companions by invite link (WhatsApp) or by exact email / @username.
--  • Everything that was "the other person" now means "my active companion".
--  • Anurag and Neha keep all their data and become each other's companion.
-- Safe to run more than once.

create extension if not exists pgcrypto with schema extensions;

-- ───────────────────────── profiles ─────────────────────────

alter table public.profiles drop constraint if exists profiles_side_key;
alter table public.profiles alter column side drop not null;
alter table public.profiles alter column display_name set default 'Friend';
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists find_by_email boolean not null default true;

do $$ begin
  alter table public.profiles add constraint username_format check (username ~ '^[a-z0-9._]{3,20}$');
exception when duplicate_object then null;
end $$;
do $$ begin
  alter table public.profiles add constraint display_name_length check (char_length(display_name) between 1 and 40);
exception when duplicate_object then null;
end $$;
create unique index if not exists profiles_username_unique on public.profiles (lower(username)) where username is not null;
create unique index if not exists profiles_email_unique on public.profiles (lower(email)) where email is not null;

-- people may edit their own name, look, username and privacy switch; email and PIN state stay server-managed
revoke update on public.profiles from authenticated;
grant update (onboarded, question_level, display_name, side, username, find_by_email) on public.profiles to authenticated;

-- New sign-ups get a profile automatically (they finish it on the setup screen).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  nm := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', ''), 'Friend');
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    left(split_part(nm, ' ', 1), 40),
    case when new.email is null or new.email like '%@pin.inscapio.in' then null else lower(new.email) end
  )
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── companions ─────────────────────────

create table if not exists public.companionships (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.profiles (id) on delete cascade,
  user_b     uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'active' check (status in ('active', 'ended')),
  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  ended_by   uuid,
  check (user_a <> user_b)
);
create unique index if not exists one_active_a on public.companionships (user_a) where status = 'active';
create unique index if not exists one_active_b on public.companionships (user_b) where status = 'active';
alter table public.companionships enable row level security;
drop policy if exists "my companionships" on public.companionships;
create policy "my companionships" on public.companionships for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());
revoke insert, update, delete on public.companionships from anon, authenticated;
grant select on public.companionships to authenticated;

create or replace function public.companion_of(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case when user_a = p then user_b else user_a end
  from public.companionships where status = 'active' and (user_a = p or user_b = p) limit 1
$$;
create or replace function public.my_companion() returns uuid
language sql stable security definer set search_path = public as $$
  select public.companion_of(auth.uid())
$$;
create or replace function public.my_pair() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.companionships where status = 'active' and (user_a = auth.uid() or user_b = auth.uid()) limit 1
$$;
grant execute on function public.my_companion(), public.my_pair() to authenticated;
revoke execute on function public.companion_of(uuid) from public, anon, authenticated;

-- Requests: by email / @username ("direct") or by invite link ("link").
-- Nobody reads this table directly: only through the functions below, so a
-- sender can never learn whether an email or @username belongs to someone.
create table if not exists public.companion_requests (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('direct', 'link')),
  target     text not null default '' check (char_length(target) <= 120),
  token_hash text unique,
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  decided_at timestamptz,
  reminded   boolean not null default false
);
create index if not exists companion_requests_to on public.companion_requests (to_user, status);
create index if not exists companion_requests_from on public.companion_requests (from_user, status);
alter table public.companion_requests enable row level security;
revoke all on public.companion_requests from anon, authenticated;

create table if not exists public.blocks (
  blocker    uuid not null references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
drop policy if exists "my blocks" on public.blocks;
create policy "my blocks" on public.blocks for select to authenticated using (blocker = auth.uid());
revoke insert, update, delete on public.blocks from anon, authenticated;
grant select on public.blocks to authenticated;

-- is this username free? (usernames are public handles)
create or replace function public.username_available(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(trim(p)) ~ '^[a-z0-9._]{3,20}$'
     and not exists (select 1 from public.profiles where lower(username) = lower(trim(p)))
$$;
grant execute on function public.username_available(text) to anon, authenticated;

create or replace function public.start_companionship(a uuid, b uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  perform pg_advisory_xact_lock(hashtext('companionship'));
  -- a = who invited, b = who is accepting
  if public.companion_of(b) is not null then raise exception 'End your current companionship first'; end if;
  if public.companion_of(a) is not null then raise exception 'They already have a companion right now'; end if;
  insert into public.companionships (user_a, user_b) values (a, b) returning id into cid;
  -- any other open requests involving either person are no longer needed
  update public.companion_requests set status = 'cancelled', decided_at = now()
   where status = 'pending' and (from_user in (a, b) or to_user in (a, b));
  return cid;
end $$;
revoke execute on function public.start_companionship(uuid, uuid) from public, anon, authenticated;

create or replace function public.check_can_invite() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid() and username is not null) then
    raise exception 'Finish setting up your profile first';
  end if;
  if public.my_companion() is not null then raise exception 'You already have a companion'; end if;
  if exists (select 1 from public.companion_requests where from_user = auth.uid() and status = 'pending' and expires_at > now()) then
    raise exception 'Cancel your waiting request first';
  end if;
  if (select count(*) from public.companion_requests where from_user = auth.uid() and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'That’s a lot of requests today — try again tomorrow';
  end if;
end $$;
revoke execute on function public.check_can_invite() from public, anon, authenticated;

-- By exact email or @username. Always "succeeds", whether or not that person exists.
create or replace function public.send_companion_request(p_target text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t text; target uuid; rid uuid;
begin
  perform public.check_can_invite();
  t := lower(trim(p_target));
  if t like '@%' then t := substr(t, 2); end if;
  if char_length(t) < 3 or char_length(t) > 120 then raise exception 'Type an email or @username'; end if;
  if position('@' in t) > 0 then
    select id into target from public.profiles where lower(email) = t and find_by_email;
  else
    select id into target from public.profiles where lower(username) = t;
  end if;
  if target = auth.uid() then raise exception 'That’s you 🙂'; end if;
  if target is not null and exists (select 1 from public.blocks where blocker = target and blocked = auth.uid()) then
    target := null;
  end if;
  insert into public.companion_requests (from_user, to_user, kind, target)
  values (auth.uid(), target, 'direct', left(trim(p_target), 120)) returning id into rid;
  return rid;
end $$;

-- A one-time invite link to share on WhatsApp. Returns the secret token once.
create or replace function public.create_invite_link() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare alphabet text := 'abcdefghjkmnpqrstuvwxyz23456789'; raw text := ''; bytes bytea := extensions.gen_random_bytes(14); i int;
begin
  perform public.check_can_invite();
  for i in 0..13 loop raw := raw || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1); end loop;
  insert into public.companion_requests (from_user, kind, target, token_hash)
  values (auth.uid(), 'link', 'invite link', encode(extensions.digest('tiny-steps-invite:' || raw, 'sha256'), 'hex'));
  return raw;
end $$;

-- Who sent this link? (Shown on the landing page, also before signing in.)
create or replace function public.invite_preview(p_token text)
returns table (name text, username text, side text)
language sql stable security definer set search_path = public, extensions as $$
  select p.display_name, p.username, p.side
  from public.companion_requests r join public.profiles p on p.id = r.from_user
  where r.kind = 'link' and r.status = 'pending' and r.expires_at > now()
    and r.token_hash = encode(extensions.digest('tiny-steps-invite:' || lower(trim(p_token)), 'sha256'), 'hex')
$$;

create or replace function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare r public.companion_requests; cid uuid;
begin
  select * into r from public.companion_requests
   where kind = 'link' and status = 'pending' and expires_at > now()
     and token_hash = encode(extensions.digest('tiny-steps-invite:' || lower(trim(p_token)), 'sha256'), 'hex');
  if r.id is null then raise exception 'This invite has expired or was already used'; end if;
  if r.from_user = auth.uid() then raise exception 'That’s your own invite 🙂 Send it to someone else'; end if;
  if exists (select 1 from public.blocks where blocker = auth.uid() and blocked = r.from_user) then raise exception 'This invite isn’t available'; end if;
  cid := public.start_companionship(r.from_user, auth.uid());
  update public.companion_requests set status = 'accepted', to_user = auth.uid(), decided_at = now() where id = r.id;
  return cid;
end $$;

create or replace function public.incoming_companion_requests()
returns table (id uuid, from_id uuid, name text, username text, side text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, p.id, p.display_name, p.username, p.side, r.created_at, r.expires_at
  from public.companion_requests r join public.profiles p on p.id = r.from_user
  where r.to_user = auth.uid() and r.kind = 'direct' and r.status = 'pending' and r.expires_at > now()
    and not exists (select 1 from public.blocks b where b.blocker = auth.uid() and b.blocked = r.from_user)
  order by r.created_at desc
$$;

create or replace function public.respond_companion_request(p_id uuid, p_accept boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare r public.companion_requests; cid uuid;
begin
  select * into r from public.companion_requests where id = p_id and to_user = auth.uid() and status = 'pending' and expires_at > now();
  if r.id is null then raise exception 'This request is no longer open'; end if;
  if p_accept then
    cid := public.start_companionship(r.from_user, auth.uid());
    update public.companion_requests set status = 'accepted', decided_at = now() where id = r.id;
    return cid;
  end if;
  update public.companion_requests set status = 'declined', decided_at = now() where id = r.id;
  return null;
end $$;

-- What the sender sees: only what they typed and a status. Declined looks like waiting until it expires.
create or replace function public.my_outgoing_request()
returns table (id uuid, kind text, target text, state text, created_at timestamptz, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.kind, r.target,
         case when r.status = 'accepted' then 'accepted'
              when r.expires_at > now() then 'waiting'
              else 'expired' end,
         r.created_at, r.expires_at
  from public.companion_requests r
  where r.from_user = auth.uid() and r.status in ('pending', 'declined', 'accepted')
    and r.created_at > now() - interval '30 days'
  order by r.created_at desc limit 1
$$;

create or replace function public.cancel_companion_request() returns void
language sql security definer set search_path = public as $$
  update public.companion_requests set status = 'cancelled', decided_at = now()
   where from_user = auth.uid() and status in ('pending', 'declined')
$$;

create or replace function public.end_companionship() returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.companionships; other uuid;
begin
  select * into c from public.companionships where status = 'active' and (user_a = auth.uid() or user_b = auth.uid());
  if c.id is null then return null; end if;
  other := case when c.user_a = auth.uid() then c.user_b else c.user_a end;
  update public.companionships set status = 'ended', ended_at = now(), ended_by = auth.uid() where id = c.id;
  update public.access_requests set status = 'revoked', expires_at = now()
   where status = 'approved' and expires_at > now() and ((requester = auth.uid() and owner = other) or (requester = other and owner = auth.uid()));
  update public.access_requests set status = 'cancelled', decided_at = now()
   where status = 'pending' and ((requester = auth.uid() and owner = other) or (requester = other and owner = auth.uid()));
  return c.id;
end $$;

create or replace function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user = auth.uid() then return; end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
  update public.companion_requests set status = 'declined', decided_at = now()
   where from_user = p_user and to_user = auth.uid() and status = 'pending';
end $$;

revoke execute on function public.send_companion_request(text), public.create_invite_link(), public.accept_invite(text),
  public.incoming_companion_requests(), public.respond_companion_request(uuid, boolean), public.my_outgoing_request(),
  public.cancel_companion_request(), public.end_companionship(), public.block_user(uuid) from public, anon;
grant execute on function public.send_companion_request(text), public.create_invite_link(), public.accept_invite(text),
  public.incoming_companion_requests(), public.respond_companion_request(uuid, boolean), public.my_outgoing_request(),
  public.cancel_companion_request(), public.end_companionship(), public.block_user(uuid) to authenticated;
revoke execute on function public.invite_preview(text) from public;
grant execute on function public.invite_preview(text) to anon, authenticated;

-- ───────────────────────── "the other person" = my companion ─────────────────────────

create or replace function public.can_view(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select target = public.my_companion() and exists (
    select 1 from public.access_requests
    where status = 'approved' and expires_at > now()
      and ((requester = auth.uid() and owner = target) or (requester = target and owner = auth.uid()))
  )
$$;

create or replace function public.request_access() returns uuid
language plpgsql security definer set search_path = public as $$
declare partner uuid; rid uuid;
begin
  partner := public.my_companion();
  if partner is null then raise exception 'Add a companion first'; end if;
  select id into rid from public.access_requests where requester = partner and owner = auth.uid() and status = 'pending';
  if rid is not null then
    update public.access_requests set status = 'approved', decided_at = now(), expires_at = now() + interval '24 hours' where id = rid;
    return rid;
  end if;
  select id into rid from public.access_requests where requester = auth.uid() and owner = partner and status = 'pending';
  if rid is null then
    insert into public.access_requests (requester, owner) values (auth.uid(), partner) returning id into rid;
  end if;
  return rid;
end $$;

drop policy if exists "members read profiles" on public.profiles;
create policy "members read profiles" on public.profiles for select to authenticated
  using (id = auth.uid() or id = public.my_companion());

drop policy if exists "send cheers" on public.cheers;
create policy "send cheers" on public.cheers for insert to authenticated
  with check (from_user = auth.uid() and to_user = public.my_companion());

drop policy if exists "send thinking of you" on public.nudges;
create policy "send thinking of you" on public.nudges for insert to authenticated
  with check (from_user = auth.uid() and to_user = public.my_companion() and kind = 'thinking_of_you');

drop policy if exists "write letters" on public.letters;
create policy "write letters" on public.letters for insert to authenticated
  with check (from_user = auth.uid() and to_user = public.my_companion());

-- questions: one stream per pair (or per person when solo)
alter table public.couple_questions add column if not exists pair_id uuid references public.companionships (id) on delete cascade;
alter table public.couple_questions add column if not exists solo_user uuid references public.profiles (id) on delete cascade;
drop index if exists public.one_question_per_day;
create unique index if not exists one_question_per_day_v2 on public.couple_questions ((coalesce(pair_id, solo_user)), asked_on);

drop policy if exists "members read questions" on public.couple_questions;
create policy "members read questions" on public.couple_questions for select to authenticated
  using ((pair_id is not null and pair_id = public.my_pair()) or solo_user = auth.uid());

drop policy if exists "answer once" on public.question_answers;
create policy "answer once" on public.question_answers for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.couple_questions q where q.id = question_id
      and ((q.pair_id is not null and q.pair_id = public.my_pair()) or q.solo_user = auth.uid())));
drop policy if exists "read theirs after answering" on public.question_answers;
create policy "read theirs after answering" on public.question_answers for select to authenticated
  using (user_id = public.my_companion() and public.i_answered(question_id));

create or replace function public.partner_answered(qid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.question_answers where question_id = qid and user_id = public.my_companion())
$$;

create or replace function public.partner_played_daily(p_game text, p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.game_scores where user_id = public.my_companion() and game = p_game and day = p_day and daily)
$$;
drop policy if exists "read their daily after I play" on public.game_scores;
create policy "read their daily after I play" on public.game_scores for select to authenticated
  using (daily and user_id = public.my_companion() and public.i_played_daily(game, day));

drop policy if exists "shared whys" on public.goal_whys;
create policy "shared whys" on public.goal_whys for select to authenticated
  using (shared and user_id = public.my_companion());

-- ───────────────────────── PIN safety, per person ─────────────────────────

create table if not exists public.pin_recovery (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  code_hash  text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.pin_reset (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.pin_throttle (
  key          text not null,
  kind         text not null,
  failures     int not null default 0,
  window_start timestamptz not null default now(),
  primary key (key, kind)
);
alter table public.pin_recovery enable row level security;
alter table public.pin_reset enable row level security;
alter table public.pin_throttle enable row level security;
revoke all on public.pin_recovery, public.pin_reset, public.pin_throttle from anon, authenticated;

alter table public.security_events add column if not exists user_id uuid references public.profiles (id) on delete cascade;
alter table public.security_events alter column side drop not null;
update public.security_events e set user_id = p.id from public.profiles p where e.user_id is null and p.side = e.side and p.display_name in ('Anurag', 'Neha');
drop policy if exists "see my own security events" on public.security_events;
create policy "see my own security events" on public.security_events for select to authenticated using (user_id = auth.uid());

create or replace function public.log_pin_changed() returns void
language sql security definer set search_path = public as $$
  insert into public.security_events (user_id, side, kind) select id, side, 'pin_changed' from public.profiles where id = auth.uid()
$$;

-- Owner-only: one-time reset code for someone who lost their PIN AND recovery code.
--     select public.issue_reset_for('anurag');
create or replace function public.issue_reset_for(p_username text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; raw text := ''; bytes bytea := extensions.gen_random_bytes(16); i int; uid uuid;
begin
  select id into uid from public.profiles where lower(username) = lower(trim(leading '@' from p_username));
  if uid is null then raise exception 'No such username'; end if;
  for i in 0..15 loop raw := raw || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1); end loop;
  insert into public.pin_reset (user_id, token_hash, expires_at, used_at, created_at)
  values (uid, encode(extensions.digest('tiny-steps-reset:' || raw, 'sha256'), 'hex'), now() + interval '30 minutes', null, now())
  on conflict (user_id) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at, used_at = null, created_at = now();
  insert into public.security_events (user_id, kind) values (uid, 'reset_code_issued');
  return substr(raw, 1, 4) || '-' || substr(raw, 5, 4) || '-' || substr(raw, 9, 4) || '-' || substr(raw, 13, 4);
end $$;
revoke execute on function public.issue_reset_for(text) from public, anon, authenticated;

-- ───────────────────────── Anurag & Neha: keep everything ─────────────────────────

do $$
declare a uuid; n uuid;
begin
  select id into a from public.profiles where side = 'him' and display_name = 'Anurag' order by created_at limit 1;
  select id into n from public.profiles where side = 'her' and display_name = 'Neha' order by created_at limit 1;

  if a is not null then
    update public.profiles set username = coalesce(username, 'anurag'), email = coalesce(email, 'anuragsingh.v25@gmail.com'), onboarded = true where id = a;
    insert into public.pin_recovery (user_id, code_hash, created_at)
      select a, code_hash, created_at from public.recovery_codes where side = 'him' on conflict do nothing;
    -- same login email as Google, so "Continue with Google" opens this same account
    if not exists (select 1 from auth.users where lower(email) = 'anuragsingh.v25@gmail.com') then
      update auth.users set email = 'anuragsingh.v25@gmail.com', email_confirmed_at = coalesce(email_confirmed_at, now()) where id = a;
      if to_regclass('auth.identities') is not null then
        execute 'update auth.identities set identity_data = identity_data || jsonb_build_object(''email'', ''anuragsingh.v25@gmail.com'', ''email_verified'', true) where user_id = $1 and provider = ''email''' using a;
      end if;
    end if;
  end if;

  if n is not null then
    update public.profiles set username = coalesce(username, 'neha'), email = coalesce(email, 'nehakri2892@gmail.com'), onboarded = true where id = n;
    insert into public.pin_recovery (user_id, code_hash, created_at)
      select n, code_hash, created_at from public.recovery_codes where side = 'her' on conflict do nothing;
    if not exists (select 1 from auth.users where lower(email) = 'nehakri2892@gmail.com') then
      update auth.users set email = 'nehakri2892@gmail.com', email_confirmed_at = coalesce(email_confirmed_at, now()) where id = n;
      if to_regclass('auth.identities') is not null then
        execute 'update auth.identities set identity_data = identity_data || jsonb_build_object(''email'', ''nehakri2892@gmail.com'', ''email_verified'', true) where user_id = $1 and provider = ''email''' using n;
      end if;
    end if;
  end if;

  if a is not null and n is not null and not exists (
    select 1 from public.companionships where (user_a = a and user_b = n) or (user_a = n and user_b = a)
  ) then
    insert into public.companionships (user_a, user_b, started_at)
    values (a, n, least((select created_at from public.profiles where id = a), (select created_at from public.profiles where id = n)));
  end if;

  -- your existing questions belong to your pair
  update public.couple_questions set pair_id = (
    select id from public.companionships where status = 'active' and ((user_a = a and user_b = n) or (user_a = n and user_b = a)) limit 1
  ) where pair_id is null and solo_user is null;
end $$;

do $$ begin
  begin
    alter publication supabase_realtime add table public.companionships;
  exception when duplicate_object or undefined_object then null;
  end;
end $$;
