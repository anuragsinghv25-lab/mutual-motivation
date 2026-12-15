-- Release 6: motivation nudges are on by default (switch off any time in the app).
-- Safe to run more than once.
alter table public.notify_settings alter column daily set default true;
update public.notify_settings set daily = true, updated_at = now() where daily = false and updated_at < '2026-12-16';
