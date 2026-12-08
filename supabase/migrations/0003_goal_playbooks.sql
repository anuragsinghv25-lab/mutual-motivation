-- tiny steps · Goal playbooks (run after 0002). Safe to re-run.
-- Adds the goal type (job switch, exam…), the agreed gap analysis, and a
-- "track" per task (Skills, Resume & LinkedIn, Applications…).

alter table public.goals add column if not exists goal_type text not null default 'general';
alter table public.goals add column if not exists analysis jsonb;
alter table public.goal_tasks add column if not exists track text;
