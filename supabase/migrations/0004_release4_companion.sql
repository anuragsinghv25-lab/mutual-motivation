-- tiny steps · Release 4 · Momo & Mimi's corner, questions, letters
-- Run once in Supabase → SQL Editor (after 0001–0003). Safe to re-run.
--
--  • couple questions every 2–3 days: an answer only unlocks the other's after you answer
--  • feelings check-ins: private to their owner, ALWAYS (never shared, even while sharing)
--  • "thinking of you" nudges and "letter opened" notes
--  • "Open when" letters: sealed until the other person opens one
--  • my_rhythm(): reads your own last 3 weeks and says how you seem lately

-- ───────────────────────── questions ─────────────────────────

alter table public.profiles add column if not exists question_level int not null default 1 check (question_level between 1 and 3);
grant update (onboarded, question_level) on public.profiles to authenticated;

create table if not exists public.couple_questions (
  id         uuid primary key default gen_random_uuid(),
  level      int not null default 1,
  text       text not null check (char_length(text) between 3 and 300),
  asked_on   date not null default public.ist_today(),
  created_at timestamptz not null default now()
);
create unique index if not exists one_question_per_day on public.couple_questions (asked_on);

create table if not exists public.question_answers (
  question_id uuid not null references public.couple_questions (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answer      text not null check (char_length(answer) between 1 and 1000),
  created_at  timestamptz not null default now(),
  primary key (question_id, user_id)
);

create or replace function public.i_answered(qid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.question_answers where question_id = qid and user_id = auth.uid())
$$;

-- "Neha answered" — true/false only, never the text
create or replace function public.partner_answered(qid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member() and exists (select 1 from public.question_answers where question_id = qid and user_id <> auth.uid())
$$;
grant execute on function public.partner_answered(uuid), public.i_answered(uuid) to authenticated;

alter table public.couple_questions enable row level security;
alter table public.question_answers enable row level security;

drop policy if exists "members read questions" on public.couple_questions;
create policy "members read questions" on public.couple_questions
  for select to authenticated using (public.is_member());

drop policy if exists "answer once" on public.question_answers;
create policy "answer once" on public.question_answers
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());
drop policy if exists "read own answers" on public.question_answers;
create policy "read own answers" on public.question_answers
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "read theirs after answering" on public.question_answers;
create policy "read theirs after answering" on public.question_answers
  for select to authenticated using (public.is_member() and public.i_answered(question_id));

-- ───────────────────────── feelings (always private) ─────────────────────────

create table if not exists public.feelings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  feeling    text not null check (feeling in ('anxious', 'low', 'overwhelmed', 'frustrated', 'drained', 'lonely', 'okay')),
  note       text check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
alter table public.feelings enable row level security;
drop policy if exists "only me" on public.feelings;
create policy "only me" on public.feelings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ───────────────────────── nudges ─────────────────────────

create table if not exists public.nudges (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('thinking_of_you', 'letter_opened')),
  ref        text,
  created_at timestamptz not null default now(),
  seen_at    timestamptz
);
alter table public.nudges enable row level security;
drop policy if exists "send thinking of you" on public.nudges;
create policy "send thinking of you" on public.nudges
  for insert to authenticated with check (from_user = auth.uid() and to_user <> auth.uid() and kind = 'thinking_of_you' and public.is_member());
drop policy if exists "my nudges" on public.nudges;
create policy "my nudges" on public.nudges
  for select to authenticated using (from_user = auth.uid() or to_user = auth.uid());
drop policy if exists "mark seen" on public.nudges;
create policy "mark seen" on public.nudges
  for update to authenticated using (to_user = auth.uid()) with check (to_user = auth.uid());
revoke update on public.nudges from authenticated;
grant update (seen_at) on public.nudges to authenticated;

-- ───────────────────────── "Open when" letters ─────────────────────────

create table if not exists public.letters (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  occasion   text not null check (char_length(occasion) between 2 and 120),
  body       text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  opened_at  timestamptz,
  check (from_user <> to_user)
);
alter table public.letters enable row level security;
drop policy if exists "write letters" on public.letters;
create policy "write letters" on public.letters
  for insert to authenticated with check (from_user = auth.uid() and public.is_member());
drop policy if exists "writer reads" on public.letters;
create policy "writer reads" on public.letters
  for select to authenticated using (from_user = auth.uid());
drop policy if exists "reader reads opened" on public.letters;
create policy "reader reads opened" on public.letters
  for select to authenticated using (to_user = auth.uid() and opened_at is not null);
drop policy if exists "writer deletes sealed" on public.letters;
create policy "writer deletes sealed" on public.letters
  for delete to authenticated using (from_user = auth.uid() and opened_at is null);

-- Sealed letters waiting for me: occasion only, never the text.
create or replace function public.sealed_letters() returns table (id uuid, occasion text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.id, l.occasion, l.created_at from public.letters l
  where l.to_user = auth.uid() and l.opened_at is null
  order by l.created_at
$$;

-- Open one: returns the text, marks it opened, tells the writer.
create or replace function public.open_letter(lid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare l public.letters;
begin
  select * into l from public.letters where id = lid and to_user = auth.uid();
  if l.id is null then raise exception 'not found'; end if;
  if l.opened_at is null then
    update public.letters set opened_at = now() where id = lid;
    insert into public.nudges (from_user, to_user, kind, ref) values (auth.uid(), l.from_user, 'letter_opened', l.occasion);
  end if;
  return l.body;
end $$;
grant execute on function public.sealed_letters(), public.open_letter(uuid) to authenticated;

-- ───────────────────────── how you seem lately ─────────────────────────
-- Compares your last 3 days with your own usual pace over the 18 days before.
-- Only ever reads the caller's own data.

create or replace function public.my_rhythm() returns json
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  today date := public.ist_today();
  joined date;
  recent numeric;
  base numeric;
  active_today boolean;
  last_before date;
  gap int;
  active5 int;
  avg_energy numeric;
begin
  if me is null then return json_build_object('state', 'steady', 'reason', ''); end if;
  select (created_at at time zone 'Asia/Kolkata')::date into joined from public.profiles where id = me;

  with days as (select generate_series(today - 20, today, interval '1 day')::date as d),
  score as (
    select d,
      (select count(*) from public.tasks t where t.user_id = me and t.done and (t.done_at at time zone 'Asia/Kolkata')::date = d)
      + (select count(*) from public.goal_tasks g where g.user_id = me and g.status = 'done' and (g.done_at at time zone 'Asia/Kolkata')::date = d)
      + coalesce((select sum(minutes) from public.focus_sessions f where f.user_id = me and f.day = d), 0) / 25.0
      + (select count(*) from public.checkins c where c.user_id = me and c.day = d) * 0.5 as s
    from days
  )
  select
    coalesce(sum(s) filter (where d > today - 3), 0),
    coalesce(avg(s) filter (where d <= today - 3 and d >= greatest(joined, today - 20)), 0) * 3,
    coalesce(bool_or(s > 0) filter (where d = today), false),
    max(d) filter (where d < today and s > 0),
    count(*) filter (where d > today - 5 and s > 0)
  into recent, base, active_today, last_before, active5
  from score;

  select avg(e.energy) into avg_energy from (
    select c.energy from public.checkins c where c.user_id = me and c.day > today - 4 order by c.day desc limit 3
  ) e;

  gap := case when last_before is null then null else today - last_before end;

  if today - coalesce(joined, today) < 3 then
    return json_build_object('state', 'steady', 'reason', 'Just getting started. Every step counts.');
  elsif active_today and gap is not null and gap >= 3 then
    return json_build_object('state', 'comeback', 'reason', format('Back after %s days away.', gap));
  elsif recent = 0 then
    return json_build_object('state', 'struggling', 'reason', 'A few quiet days.');
  elsif avg_energy is not null and avg_energy <= 1 and recent < base then
    return json_build_object('state', 'struggling', 'reason', 'Low energy and a lighter few days.');
  elsif base > 0 and recent < base * 0.5 then
    return json_build_object('state', 'slipping', 'reason', 'Less than your usual these last 3 days.');
  elsif active5 >= 4 and (base = 0 or recent >= base * 1.2) then
    return json_build_object('state', 'thriving', 'reason', 'Showing up most days, above your usual pace.');
  end if;
  return json_build_object('state', 'steady', 'reason', 'Right around your usual rhythm.');
end $$;
grant execute on function public.my_rhythm() to authenticated;

-- ───────────────────────── realtime ─────────────────────────

do $$
declare t text;
begin
  foreach t in array array['couple_questions', 'question_answers', 'nudges', 'letters'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;
