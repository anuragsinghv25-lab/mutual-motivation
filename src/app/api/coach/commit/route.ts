// Saves an accepted plan: a brand-new goal, or a new version of an existing one.
import { caller, materialise, normalisePlan, istToday, addDays, weeksBetween, fail, json, type PlanDraft } from '@/lib/server/coach';

// Gemini can take a while to think through a plan.
export const maxDuration = 60;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const { sb, user } = who;
  const body = await request.json().catch(() => ({}));
  const today = istToday();

  try {
    if (body.mode === 'new') {
      const title = String(body.goal ?? '').trim().slice(0, 200);
      const deadline = /^\d{4}-\d{2}-\d{2}$/.test(body.deadline ?? '') ? body.deadline : addDays(today, 12 * 7);
      const totalWeeks = Math.min(52, weeksBetween(today, deadline));
      const plan = normalisePlan(body.plan as PlanDraft, totalWeeks);
      if (!title) return fail('Missing goal');

      const row = {
        user_id: user.id,
        title,
        why: typeof body.why === 'string' ? body.why.slice(0, 300) : null,
        deadline,
        hours_per_week: Math.min(60, Math.max(1, Number(body.hoursPerWeek) || 5)),
        summary: plan.summary,
        motivation: plan.motivation,
        shared: Boolean(body.shared),
        goal_type: typeof body.type === 'string' ? body.type.slice(0, 20) : 'general',
        analysis: body.analysis && typeof body.analysis === 'object' ? body.analysis : null,
      };
      let { data: goal, error } = await sb.from('goals').insert(row).select('id').single();
      if (error && /goal_type|analysis/.test(error.message)) {
        // 0003 SQL not run yet → save without the new columns
        const { goal_type: _t, analysis: _a, ...older } = row;
        void _t;
        void _a;
        ({ data: goal, error } = await sb.from('goals').insert(older).select('id').single());
      }
      if (error || !goal) throw new Error(error?.message);

      const answers = (Array.isArray(body.answers) ? body.answers : []).slice(0, 10);
      if (answers.length)
        await sb.from('goal_answers').insert(
          answers.map((a: { question: string; answer: string }, idx: number) => ({ goal_id: goal.id, user_id: user.id, idx, question: String(a.question).slice(0, 300), answer: String(a.answer).slice(0, 500) })),
        );
      await materialise(sb, { goalId: goal.id, userId: user.id, version: 1, startDay: today, plan });
      return json({ ok: true, goalId: goal.id });
    }

    if (body.mode === 'replan') {
      const { data: goal } = await sb.from('goals').select('id, user_id, version, deadline').eq('id', body.goalId).maybeSingle();
      if (!goal || goal.user_id !== user.id) return fail('Goal not found', 404);
      const newDeadline = /^\d{4}-\d{2}-\d{2}$/.test(body.newDeadline ?? '') && body.newDeadline > today ? body.newDeadline : goal.deadline ?? addDays(today, 12 * 7);
      const totalWeeks = Math.min(52, weeksBetween(today, newDeadline));
      const plan = normalisePlan(body.plan as PlanDraft, totalWeeks);
      const next = goal.version + 1;

      // finished work stays; unfinished future work of the old version is set aside
      await sb.from('goal_tasks').update({ status: 'dropped' }).eq('goal_id', goal.id).eq('status', 'todo').gte('day', today);
      await sb.from('goal_phases').update({ status: 'dropped' }).eq('goal_id', goal.id).eq('version', goal.version).neq('status', 'done');
      await materialise(sb, { goalId: goal.id, userId: user.id, version: next, startDay: today, plan });
      await sb
        .from('goals')
        .update({ version: next, deadline: newDeadline, summary: plan.summary, motivation: plan.motivation, updated_at: new Date().toISOString() })
        .eq('id', goal.id);
      await sb.from('goal_changes').insert({
        goal_id: goal.id,
        user_id: user.id,
        from_version: goal.version,
        to_version: next,
        reason: String(body.reason ?? '').slice(0, 300) || 'Plan updated',
        summary: typeof body.message === 'string' ? body.message.slice(0, 500) : null,
      });
      return json({ ok: true, version: next });
    }
    return fail('Unknown mode');
  } catch (e) {
    console.error(e);
    return fail('Couldn’t save the plan. Try again?', 500);
  }
}
