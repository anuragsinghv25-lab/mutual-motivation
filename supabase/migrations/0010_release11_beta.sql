-- Release 11: beta launch (30 people). Safe to run more than once.

-- How many AI calls each person made per day (keeps the Gemini bill predictable). Server only.
create table if not exists public.ai_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null default public.ist_today(),
  calls   int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create or replace function public.bump_ai_usage(p_user uuid) returns int
language sql security definer set search_path = public as $$
  insert into public.ai_usage (user_id, day, calls) values (p_user, public.ist_today(), 1)
  on conflict (user_id, day) do update set calls = public.ai_usage.calls + 1
  returning calls
$$;
revoke execute on function public.bump_ai_usage(uuid) from public, anon, authenticated;

-- In-app feedback. People can send; only the owner reads it (Supabase → Table Editor → feedback).
create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid default auth.uid() references public.profiles (id) on delete set null,
  feeling    int check (feeling between 0 and 4),
  liked      text[] not null default '{}',
  message    text check (char_length(message) <= 2000),
  screen     text check (char_length(screen) <= 40),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
drop policy if exists "send feedback" on public.feedback;
create policy "send feedback" on public.feedback for insert to authenticated with check (user_id = auth.uid());
grant insert on public.feedback to authenticated;
