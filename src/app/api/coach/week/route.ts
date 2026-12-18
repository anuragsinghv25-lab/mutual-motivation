// Plans this week's daily tasks for a goal, adjusted to how last week went.
// Called automatically when a week starts that has no tasks yet.
import { aiQuota } from '@/lib/server/limits';
import { caller, weekPrompt, weekGuidance, weekTasksSchema, COACH_SYSTEM, istToday, addDays, fail, json, type PlanTask } from '@/lib/server/coach';
import { askJson, hasGemini } from '@/lib/server/gemini';

// Gemini can take a while to think through a plan.
export const maxDuration = 60;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const { sb, user } = who;
  const { goalId } = await request.json().catch(() => ({}));
  const today = istToday();

  const { data: goal } = await sb.from('goals').select('*').eq('id', goalId).maybeSingle();
  if (!goal || goal.user_id !== user.id) return fail('Goal not found', 404);
  if (goal.status !== 'active') return json({ ok: true, skipped: 'not active' });

  const { data: week } = await sb
    .from('goal_weeks')
    .select('id, week_no, start_date, focus, planned, phase_id')
    .eq('goal_id', goal.id)
    .eq('version', goal.version)
    .lte('start_date', today)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!week) return json({ ok: true, skipped: 'no current week' });
  if (week.planned) return json({ ok: true, skipped: 'already planned' });
  if (addDays(week.start_date, 6) < today) return json({ ok: true, skipped: 'plan finished' });

  // Claim the week first so two phones can't plan it twice.
  const { data: claimed } = await sb.from('goal_weeks').update({ planned: true }).eq('id', week.id).eq('planned', false).select('id');
  if (!claimed?.length) return json({ ok: true, skipped: 'already planned' });

  const { data: phase } = await sb.from('goal_phases').select('title').eq('id', week.phase_id).maybeSingle();
  const { data: last } = await sb
    .from('goal_tasks')
    .select('status')
    .eq('goal_id', goal.id)
    .gte('day', addDays(week.start_date, -7))
    .lt('day', week.start_date)
    .neq('status', 'dropped');
  const lastWeek = {
    done: (last ?? []).filter((t) => t.status === 'done').length,
    skipped: (last ?? []).filter((t) => t.status !== 'done').length,
    total: (last ?? []).length,
  };

  let tasks: PlanTask[] = [];
  let note = 'New week, fresh start. Small steps count.';
  if (hasGemini()) {
    try {
      const out = await askJson<{ note: string; tasks: PlanTask[] }>({
        system: COACH_SYSTEM,
        prompt: weekPrompt({
          goal: goal.title,
          hoursPerWeek: goal.hours_per_week ?? 5,
          weekNo: week.week_no,
          focus: week.focus,
          phaseTitle: phase?.title ?? '',
          lastWeek,
          notes: weekGuidance(goal.goal_type),
        }),
        schema: weekTasksSchema,
        budgetMs: 50_000,
      });
      tasks = out.tasks ?? [];
      note = out.note || note;
    } catch (e) {
      console.error(e);
    }
  }
  if (!tasks.length) tasks = [1, 3, 5].map((day) => ({ week: week.week_no, day, title: week.focus.slice(0, 70), minutes: 30 }));

  // only days from today onwards, max 3 per day
  const perDay = new Map<number, number>();
  const rows = tasks
    .map((t) => ({ ...t, day: Math.min(7, Math.max(1, Math.round(t.day || 1))) }))
    .filter((t) => {
      const n = perDay.get(t.day) ?? 0;
      perDay.set(t.day, n + 1);
      return n < 3 && addDays(week.start_date, t.day - 1) >= today;
    })
    .map((t) => ({
      goal_id: goal.id,
      user_id: user.id,
      version: goal.version,
      week_id: week.id,
      day: addDays(week.start_date, t.day - 1),
      text: String(t.title).slice(0, 200),
      minutes: Math.min(180, Math.max(5, Math.round(t.minutes || 30))),
      track: t.track ? String(t.track).slice(0, 40) : null,
    }));
  if (rows.length) {
    const { error } = await sb.from('goal_tasks').insert(rows);
    if (error && /track/.test(error.message)) await sb.from('goal_tasks').insert(rows.map(({ track: _, ...r }) => (void _, r)));
  }
  return json({ ok: true, planned: rows.length, note, lastWeek });
}
