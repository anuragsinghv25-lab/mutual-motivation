// A short, personal note from Momo / Mimi for how you seem lately.
// Uses only: the rhythm state, your goal's "why", and how many steps you finished recently.
// Never sends feelings check-ins or private notes to the AI.
import { aiQuota } from '@/lib/server/limits';
import { caller, fail, json, istToday, addDays } from '@/lib/server/coach';
import { askJson, hasGemini } from '@/lib/server/gemini';

export const maxDuration = 45;

const STATES = ['thriving', 'steady', 'slipping', 'struggling', 'comeback'] as const;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const { sb, user } = who;
  const body = await request.json().catch(() => ({}));
  const state = STATES.includes(body.state) ? (body.state as (typeof STATES)[number]) : 'steady';
  if (!hasGemini()) return json({ note: null });

  const since = addDays(istToday(), -3);
  const [{ data: goal }, { count: doneTasks }, { count: doneGoalTasks }] = await Promise.all([
    sb.from('goals').select('title, why, motivation').eq('user_id', user.id).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    sb.from('tasks').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('done', true).gte('day', since),
    sb.from('goal_tasks').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'done').gte('day', since),
  ]);
  const buddy = user.side === 'her' ? 'Mimi, a gentle bunny' : 'Momo, a cheerful fox';

  try {
    const out = await askJson<{ note: string }>({
      system: `You are ${buddy}, the companion in a small app that helps ${user.display_name} stay disciplined. You write like a caring friend: plain words, no clichés, no lecturing. Never mention therapy, diagnoses or medication.`,
      prompt: `How ${user.display_name} seems lately: ${state}${body.reason ? ` (${String(body.reason).slice(0, 120)})` : ''}.
Steps finished in the last 3 days: ${(doneTasks ?? 0) + (doneGoalTasks ?? 0)}.
${goal ? `Their main goal: "${goal.title}". Why it matters to them: "${goal.why ?? goal.motivation ?? ''}".` : 'No goal set yet.'}
Write 2 short sentences (max 40 words) for this moment:
- thriving: celebrate, maybe suggest one slightly bigger step.
- steady: quiet encouragement to keep the rhythm.
- slipping: kind, suggest making tomorrow tiny; remind them of their why.
- struggling: comfort first, NO tasks or pressure; rest is allowed; you're proud of them for opening the app.
- comeback: big warm welcome back, no guilt about the gap.
Return {"note": "..."}.`,
      schema: { type: 'object', properties: { note: { type: 'string' } }, required: ['note'] },
      budgetMs: 35_000,
    });
    return json({ note: (out.note ?? '').slice(0, 300) || null });
  } catch (e) {
    console.error(e);
    return json({ note: null });
  }
}
