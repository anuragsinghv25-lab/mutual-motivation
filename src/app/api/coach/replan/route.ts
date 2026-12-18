// "Something changed": shows how the plan would change. Nothing is saved until accepted (see /commit).
import { aiQuota } from '@/lib/server/limits';
import {
  caller, replanPrompt, replanSchema, COACH_SYSTEM, normalisePlan, samplePlan, istToday, addDays, weeksBetween, fail, json, type ReplanDraft,
} from '@/lib/server/coach';
import { askJson, hasGemini } from '@/lib/server/gemini';

// Gemini can take a while to think through a plan.
export const maxDuration = 120;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const { sb, user } = who;
  const body = await request.json().catch(() => ({}));
  const change = typeof body.change === 'string' ? body.change.trim().slice(0, 500) : '';
  if (change.length < 3) return fail('Say what changed');
  const today = istToday();

  const { data: goal } = await sb.from('goals').select('*').eq('id', body.goalId).maybeSingle();
  if (!goal || goal.user_id !== user.id) return fail('Goal not found', 404);

  const [{ data: tasks }, { data: phases }] = await Promise.all([
    sb.from('goal_tasks').select('text, status, day').eq('goal_id', goal.id).neq('status', 'dropped').order('day'),
    sb.from('goal_phases').select('title, end_date, status').eq('goal_id', goal.id).eq('version', goal.version).order('idx'),
  ]);
  const all = tasks ?? [];
  const done = all.filter((t) => t.status === 'done').map((t) => t.text);
  const progressPct = all.length ? Math.round((done.length / all.length) * 100) : 0;
  const remainingPhases = (phases ?? []).filter((p) => p.end_date >= today && p.status !== 'done').map((p) => p.title);

  const asked = /^\d{4}-\d{2}-\d{2}$/.test(body.newDeadline ?? '') ? body.newDeadline : null;
  const deadline = asked ?? goal.deadline ?? addDays(today, 12 * 7);
  const totalWeeks = Math.min(52, weeksBetween(today, deadline > today ? deadline : addDays(today, 28)));

  if (!hasGemini()) {
    const plan = samplePlan(goal.title, totalWeeks);
    return json({
      draft: { ...plan, message: 'Here’s an updated path from today. (Sample: add a Gemini key for a real re-plan.)', keep: done.slice(-3), drop: [], add: [change], new_deadline: asked ?? '' },
      totalWeeks,
      sample: true,
    });
  }
  try {
    const raw = await askJson<ReplanDraft>({
      system: COACH_SYSTEM,
      prompt: replanPrompt({ goal: goal.title, change, hoursPerWeek: goal.hours_per_week ?? 5, deadline: goal.deadline, today, totalWeeks, done, remainingPhases, progressPct, type: goal.goal_type }),
      schema: replanSchema,
      smart: true,
      budgetMs: 100_000,
    });
    // If the model proposes a different deadline, rebuild the calendar length around it.
    const proposed = /^\d{4}-\d{2}-\d{2}$/.test(raw.new_deadline ?? '') && raw.new_deadline > today ? raw.new_deadline : asked ?? '';
    const weeks = proposed ? Math.min(52, weeksBetween(today, proposed)) : totalWeeks;
    const plan = normalisePlan(raw, weeks);
    return json({ draft: { ...raw, ...plan, new_deadline: proposed }, totalWeeks: weeks, progressPct });
  } catch (e) {
    console.error(e);
    return fail('Couldn’t re-plan right now. Try again in a minute?', 502);
  }
}
