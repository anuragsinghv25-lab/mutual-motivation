-- Release 7: brain games. Safe to run more than once.

create table if not exists public.game_scores (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game       text not null check (game in ('sprint', 'puzzle')),
  daily      boolean not null default false,          -- the shared daily sprint / daily puzzle
  day        date not null default public.ist_today(),
  config     text not null default '',               -- sprint settings, or the puzzle kind
  score      int not null check (score between 0 and 100000),
  correct    int check (correct between 0 and 10000),
  total      int check (total between 0 and 10000),
  ms         int check (ms between 0 and 7200000),
  solved     boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists game_scores_user on public.game_scores (user_id, game, config);
-- only your first try at a daily game counts
create unique index if not exists one_daily_try on public.game_scores (user_id, game, day) where daily;

alter table public.game_scores enable row level security;

-- Did I already play this daily game? (Then I may see the other person's result.)
create or replace function public.i_played_daily(p_game text, p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.game_scores where user_id = auth.uid() and game = p_game and day = p_day and daily);
$$;
revoke all on function public.i_played_daily(text, date) from public, anon;
grant execute on function public.i_played_daily(text, date) to authenticated;

-- Has the other person played it? (yes/no only, never the score)
create or replace function public.partner_played_daily(p_game text, p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member() and exists (
    select 1 from public.game_scores where user_id <> auth.uid() and game = p_game and day = p_day and daily);
$$;
revoke all on function public.partner_played_daily(text, date) from public, anon;
grant execute on function public.partner_played_daily(text, date) to authenticated;

drop policy if exists "save my scores" on public.game_scores;
create policy "save my scores" on public.game_scores for insert to authenticated
  with check (user_id = auth.uid() and (not daily or day = public.ist_today()));
drop policy if exists "read my scores" on public.game_scores;
create policy "read my scores" on public.game_scores for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "read their daily after I play" on public.game_scores;
create policy "read their daily after I play" on public.game_scores for select to authenticated
  using (daily and public.is_member() and public.i_played_daily(game, day));

grant select, insert on public.game_scores to authenticated;

-- game notifications switch
alter table public.notify_settings add column if not exists games boolean not null default true;

do $$ begin
  begin
    alter publication supabase_realtime add table public.game_scores;
  exception when duplicate_object or undefined_object then null;
  end;
end $$;
