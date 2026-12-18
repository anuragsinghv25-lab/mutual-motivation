// Momo's read of where you stand: strengths, the biggest gaps, and what to start with.
// Shown to the person to agree with (or edit) before the plan is built.
import { aiQuota } from '@/lib/server/limits';
import { caller, analysisPrompt, analysisSchema, COACH_SYSTEM, fail, json, type GapAnalysis } from '@/lib/server/coach';
import { playbookFor } from '@/lib/server/playbooks';
import { askJson, hasGemini } from '@/lib/server/gemini';

export const maxDuration = 60;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const body = await request.json().catch(() => ({}));
  const goal = typeof body.goal === 'string' ? body.goal.trim().slice(0, 300) : '';
  const answers = (Array.isArray(body.answers) ? body.answers : []).filter((a: { answer?: string }) => a?.answer).slice(0, 20);
  if (goal.length < 3) return fail('Write your goal first');
  if (!hasGemini()) return json({ analysis: null, sample: true });

  try {
    const analysis = await askJson<GapAnalysis>({ system: COACH_SYSTEM, prompt: analysisPrompt(goal, playbookFor(body.type), answers), schema: analysisSchema, smart: true, budgetMs: 55_000 });
    analysis.gaps = (analysis.gaps ?? []).slice(0, 6);
    analysis.strengths = (analysis.strengths ?? []).slice(0, 4);
    return json({ analysis });
  } catch (e) {
    console.error(e);
    return json({ analysis: null, warning: 'Skipped the gap check this time; the plan still uses your answers.' });
  }
}
