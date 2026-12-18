import { caller, fail, json } from '@/lib/server/coach';
import { aiQuota } from '@/lib/server/limits';
import { askJson, hasGemini } from '@/lib/server/gemini';
import { WHY_SYSTEM, summaryPrompt, summarySchema, type WhyAnswer } from '@/lib/server/why';

export const maxDuration = 90;

interface Summary {
  poster_line: string;
  why: string;
  for_whom: string;
  value: string;
  identity: string;
  vision: string;
  plans: { if: string; then: string }[];
}

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const body = await request.json().catch(() => ({}));
  const { data: goal } = await who.sb.from('goals').select('id, title').eq('id', String(body.goalId ?? '')).eq('user_id', who.user.id).maybeSingle();
  if (!goal) return fail('Goal not found', 404);
  const answers: WhyAnswer[] = (Array.isArray(body.answers) ? body.answers : [])
    .slice(0, 14)
    .map((x: { q?: unknown; a?: unknown }) => ({ q: String(x?.q ?? '').slice(0, 300), a: String(x?.a ?? '').slice(0, 1000) }))
    .filter((x: WhyAnswer) => x.a.trim());
  const importance = Number.isInteger(body.importance) ? Math.max(0, Math.min(10, body.importance)) : null;
  if (answers.length < 2) return fail('Answer a couple of questions first');
  if (!hasGemini()) return fail('AI isn’t set up on the server', 503);

  const buddy = who.user.side === 'her' ? 'Mimi the bunny' : 'Momo the fox';
  try {
    const s = await askJson<Summary>({
      system: WHY_SYSTEM(buddy, who.user.display_name),
      prompt: summaryPrompt(goal.title, answers, importance),
      schema: summarySchema,
      smart: true,
      budgetMs: 75_000,
    });
    const cut = (x: unknown, n: number) => String(x ?? '').trim().slice(0, n);
    return json({
      poster_line: cut(s.poster_line, 120),
      why: cut(s.why, 400),
      for_whom: cut(s.for_whom, 200),
      value: cut(s.value, 80),
      identity: cut(s.identity, 200),
      vision: cut(s.vision, 400),
      plans: (Array.isArray(s.plans) ? s.plans : []).slice(0, 3).map((p) => ({ if: cut(p.if, 140), then: cut(p.then, 140) })).filter((p) => p.if && p.then),
    });
  } catch (e) {
    console.error(e);
    return fail('Momo couldn’t write it just now — try again in a minute', 502);
  }
}
