// Builds a plan preview (nothing is saved until the person accepts it).
import { aiQuota } from '@/lib/server/limits';
import {
  caller, planPrompt, planSchema, COACH_SYSTEM, normalisePlan, samplePlan, istToday, addDays, weeksBetween, fail, json, type PlanDraft,
} from '@/lib/server/coach';
import { askJson, hasGemini } from '@/lib/server/gemini';

// Gemini can take a while to think through a plan.
export const maxDuration = 120;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const body = await request.json().catch(() => ({}));
  const goal = typeof body.goal === 'string' ? body.goal.trim() : '';
  const answers = Array.isArray(body.answers) ? body.answers.filter((a: { question?: string; answer?: string }) => a?.question && a?.answer).slice(0, 10) : [];
  const hoursPerWeek = Math.min(60, Math.max(1, Number(body.hoursPerWeek) || 5));
  const feedback = typeof body.feedback === 'string' ? body.feedback.slice(0, 300) : '';
  const type = typeof body.type === 'string' ? body.type : undefined;
  const analysis = body.analysis && typeof body.analysis === 'object' ? body.analysis : null;
  if (goal.length < 3) return fail('Write your goal first');

  const startDay = istToday();
  const deadline = typeof body.deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.deadline) ? body.deadline : addDays(startDay, 12 * 7);
  const totalWeeks = Math.min(52, weeksBetween(startDay, deadline));

  if (!hasGemini()) return json({ plan: samplePlan(goal, totalWeeks), totalWeeks, startDay, deadline, sample: true });
  try {
    const prompt = planPrompt({ goal, answers, hoursPerWeek, totalWeeks, startDay, type, analysis }) + (feedback ? `\n\nThey looked at a first draft and said: "${feedback}". Adjust accordingly.` : '');
    const raw = await askJson<PlanDraft>({ system: COACH_SYSTEM, prompt, schema: planSchema, smart: true, budgetMs: 100_000 });
    return json({ plan: normalisePlan(raw, totalWeeks), totalWeeks, startDay, deadline });
  } catch (e) {
    console.error(e);
    return fail('Couldn’t build the plan right now. Try again in a minute?', 502);
  }
}
