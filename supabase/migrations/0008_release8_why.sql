-- Release 8: "Find your why" + real cheers on wins. Safe to run more than once.

-- One "why" per goal. Private unless the owner shares it.
create table if not exists public.goal_whys (
  goal_id      uuid primary key references public.goals (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answers      jsonb not null default '[]'::jsonb,   -- the conversation (question + answer)
  why          text not null check (char_length(why) between 1 and 400),
  poster_line  text check (char_length(poster_line) <= 120),
  for_whom     text check (char_length(for_whom) <= 200),
  value        text check (char_length(value) <= 80),
  identity     text check (char_length(identity) <= 200),
  vision       text check (char_length(vision) <= 400),
  importance   int check (importance between 0 and 10),
  plans        jsonb not null default '[]'::jsonb,   -- [{ "if": "...", "then": "..." }]
  shared       boolean not null default false,
  checked_at   date,                                 -- last "is this still true?" check-in
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.goal_whys enable row level security;

drop policy if exists "my whys" on public.goal_whys;
create policy "my whys" on public.goal_whys for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()));
drop policy if exists "shared whys" on public.goal_whys;
create policy "shared whys" on public.goal_whys for select to authenticated
  using (shared and public.is_member());
grant select, insert, update, delete on public.goal_whys to authenticated;

-- Cheers point at a specific win (task, goal step or focus session) and carry its text.
alter table public.cheers add column if not exists ref_kind text;
alter table public.cheers add column if not exists ref_text text check (char_length(ref_text) <= 200);
create unique index if not exists one_cheer_per_win on public.cheers (from_user, ref_id) where ref_id is not null;

do $$ begin
  begin
    alter publication supabase_realtime add table public.cheers;
  exception when duplicate_object or undefined_object then null;
  end;
end $$;
