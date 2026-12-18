import { caller, fail, json } from '@/lib/server/coach';
import { aiQuota } from '@/lib/server/limits';
import { askJson, hasGemini } from '@/lib/server/gemini';
import { WHY_SYSTEM, followupPrompt, followupSchema, type WhyAnswer } from '@/lib/server/why';

export const maxDuration = 45;

const clean = (list: unknown): WhyAnswer[] =>
  (Array.isArray(list) ? list : [])
    .slice(0, 12)
    .map((x) => ({ q: String(x?.q ?? '').slice(0, 300), a: String(x?.a ?? '').slice(0, 1000) }))
    .filter((x) => x.a.trim());

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const body = await request.json().catch(() => ({}));
  const { data: goal } = await who.sb.from('goals').select('id, title').eq('id', String(body.goalId ?? '')).eq('user_id', who.user.id).maybeSingle();
  if (!goal) return fail('Goal not found', 404);
  const answers = clean(body.answers);
  if (!answers.length) return fail('Nothing to follow up on');
  if (!hasGemini()) return json({ reflect: '', question: '', reached: true });
  const buddy = who.user.side === 'her' ? 'Mimi the bunny' : 'Momo the fox';
  try {
    const out = await askJson<{ reflect: string; question: string; reached: boolean }>({
      system: WHY_SYSTEM(buddy, who.user.display_name),
      prompt: followupPrompt(goal.title, answers),
      schema: followupSchema,
      budgetMs: 30_000,
    });
    return json({ reflect: (out.reflect ?? '').slice(0, 200), question: (out.question ?? '').slice(0, 200), reached: Boolean(out.reached) || !out.question });
  } catch (e) {
    console.error(e);
    return json({ reflect: '', question: '', reached: true });
  }
}
