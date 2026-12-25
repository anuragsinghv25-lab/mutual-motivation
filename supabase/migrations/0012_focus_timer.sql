-- Release 11.1 — focus timer keeps running across tabs, and your phone gets a
-- notification when it ends, even if the app is closed.
-- Safe to run more than once.

create table if not exists public.focus_timers (
  user_id      uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  ends_at      timestamptz not null,
  planned      int not null check (planned between 1 and 300),
  with_partner boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists focus_timers_due on public.focus_timers (ends_at);

alter table public.focus_timers enable row level security;
drop policy if exists "own timer" on public.focus_timers;
create policy "own timer" on public.focus_timers
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.focus_timers to authenticated;

-- Once a minute, if any timer has finished, ask the app to log it and notify.
-- (Does nothing — and costs nothing — when no timer is due.)
do $outer$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.unschedule(jobid) from cron.job where jobname = 'tiny-steps-focus-timers';
  perform cron.schedule(
    'tiny-steps-focus-timers',
    '* * * * *',
    $job$select net.http_get('https://damn-motivation.vercel.app/api/push/focus')
         where exists (select 1 from public.focus_timers where ends_at <= now())$job$
  );
exception when others then
  raise notice 'Could not schedule the focus timer check: %', sqlerrm;
end
$outer$;
