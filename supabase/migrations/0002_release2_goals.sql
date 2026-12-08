-- tiny steps · Release 2 + 3 · Goal Coach
-- Run once in Supabase → SQL Editor (after 0001). Safe to re-run.
--
-- A goal is broken into phases → weeks → daily tasks (max 3 a day).
-- When something changes, the plan gets a new version: finished work is kept,
-- future unfinished tasks of the old version are marked 'dropped'.
-- Goals are private unless their owner switches "share" on, and even then the
-- other person only sees them during an accepted 24h share window.

create table if not exists public.goals (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 200),
  why            text,
  deadline       date,
  hours_per_week int check (hours_per_week between 1 and 60),
  status         text not null default 'active' check (status in ('active', 'paused', 'done', 'archived')),
  shared         boolean not null default false,
  version        int not null default 1,
  summary        text,
  motivation     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists goals_user on public.goals (user_id, status);

create table if not exists public.goal_answers (
  id       uuid primary key default gen_random_uuid(),
  goal_id  uuid not null references public.goals (id) on delete cascade,
  user_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  idx      int not null default 0,
  question text not null,
  answer   text not null
);

create table if not exists public.goal_phases (
  id         uuid primary key default gen_random_uuid(),
  goal_id    uuid not null references public.goals (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  version    int not null,
  idx        int not null,
  title      text not null,
  why        text,
  start_date date not null,
  end_date   date not null,
  status     text not null default 'upcoming' check (status in ('upcoming', 'active', 'done', 'dropped'))
);
create index if not exists phases_goal on public.goal_phases (goal_id, version, idx);

create table if not exists public.goal_weeks (
  id         uuid primary key default gen_random_uuid(),
  goal_id    uuid not null references public.goals (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  phase_id   uuid references public.goal_phases (id) on delete cascade,
  version    int not null,
  week_no    int not null,
  start_date date not null,
  focus      text not null,
  planned    boolean not null default false -- daily tasks generated yet?
);
create index if not exists weeks_goal on public.goal_weeks (goal_id, version, start_date);

create table if not exists public.goal_tasks (
  id         uuid primary key default gen_random_uuid(),
  goal_id    uuid not null references public.goals (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  week_id    uuid references public.goal_weeks (id) on delete cascade,
  version    int not null,
  day        date not null,
  text       text not null,
  minutes    int,
  status     text not null default 'todo' check (status in ('todo', 'done', 'skipped', 'dropped')),
  done_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists gtasks_user_day on public.goal_tasks (user_id, day);
create index if not exists gtasks_goal on public.goal_tasks (goal_id, version);

create table if not exists public.goal_changes (
  id           uuid primary key default gen_random_uuid(),
  goal_id      uuid not null references public.goals (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  from_version int not null,
  to_version   int not null,
  reason       text not null,
  summary      text,
  created_at   timestamptz not null default now()
);

-- ───────────────────────── who can see what ─────────────────────────

create or replace function public.goal_shared(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select shared from public.goals where id = gid), false)
$$;

alter table public.goals        enable row level security;
alter table public.goal_answers enable row level security;
alter table public.goal_phases  enable row level security;
alter table public.goal_weeks   enable row level security;
alter table public.goal_tasks   enable row level security;
alter table public.goal_changes enable row level security;

-- goals: yours to read and edit (plans themselves are written by the server)
drop policy if exists "own goals" on public.goals;
create policy "own goals" on public.goals
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "edit own goals" on public.goals;
create policy "edit own goals" on public.goals
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.goals from authenticated;
grant update (shared, status, updated_at) on public.goals to authenticated;
drop policy if exists "partner shared goals" on public.goals;
create policy "partner shared goals" on public.goals
  for select to authenticated using (shared and public.can_view(user_id));

-- child tables: owner reads; partner reads only shared goals during a share window
do $$
declare t text;
begin
  foreach t in array array['goal_answers', 'goal_phases', 'goal_weeks', 'goal_tasks', 'goal_changes'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for select to authenticated using (user_id = auth.uid())', t);
    execute format('drop policy if exists "partner shared rows" on public.%I', t);
    if t <> 'goal_answers' then -- answers stay private, always
      execute format('create policy "partner shared rows" on public.%I for select to authenticated using (public.can_view(user_id) and public.goal_shared(goal_id))', t);
    end if;
  end loop;
end $$;

-- ticking tasks off happens in the app
drop policy if exists "tick own goal tasks" on public.goal_tasks;
create policy "tick own goal tasks" on public.goal_tasks
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.goal_tasks from authenticated;
grant update (status, done_at) on public.goal_tasks to authenticated;

-- ───────────────────────── realtime ─────────────────────────

do $$
declare t text;
begin
  foreach t in array array['goals', 'goal_tasks'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;
