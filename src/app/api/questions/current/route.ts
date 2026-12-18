// The shared question. A new one is picked every 2–3 days: after 2 days if you
// both answered, after 3 days regardless. Depth = the lower of your two levels.
import { caller, fail, json, istToday } from '@/lib/server/coach';
import { askJson, hasGemini } from '@/lib/server/gemini';
import { FALLBACK, questionPrompt, questionSchema } from '@/lib/server/questions';
import { notify, companionOf } from '@/lib/server/push';

export const maxDuration = 60;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const { sb } = who;
  const today = istToday();
  // one stream of questions per pair; a solo person gets their own (private journal prompts)
  const c = await companionOf(sb, who.user.id);
  const scope = c ? { col: 'pair_id', val: c.pair } : { col: 'solo_user', val: who.user.id };
  const members = c ? [who.user.id, c.id] : [who.user.id];

  const { data: latest } = await sb.from('couple_questions').select('id, level, text, asked_on').eq(scope.col, scope.val).order('asked_on', { ascending: false }).limit(1).maybeSingle();
  let needNew = !latest;
  if (latest) {
    const age = Math.round((Date.parse(today) - Date.parse(latest.asked_on)) / 86_400_000);
    if (age >= 3) needNew = true;
    else if (age >= 2) {
      const { count } = await sb.from('question_answers').select('user_id', { count: 'exact', head: true }).eq('question_id', latest.id);
      needNew = (count ?? 0) >= members.length;
    }
  }
  if (!needNew) return json({ question: latest });

  const { data: profiles } = await sb.from('profiles').select('question_level').in('id', members);
  const level = Math.min(3, Math.max(1, Math.min(...(profiles ?? []).map((p) => p.question_level ?? 1), 3))) as 1 | 2 | 3;
  const { data: recentRows } = await sb.from('couple_questions').select('text').eq(scope.col, scope.val).order('asked_on', { ascending: false }).limit(20);
  const recent = (recentRows ?? []).map((r) => r.text);

  let text = '';
  if (hasGemini()) {
    try {
      const out = await askJson<{ question: string }>({ system: 'You write warm, simple conversation questions. JSON only.', prompt: questionPrompt(level, recent, !c), schema: questionSchema, budgetMs: 40_000 });
      text = (out.question ?? '').trim().slice(0, 280);
    } catch (e) {
      console.error(e);
    }
  }
  if (text.length < 8) text = FALLBACK[level].find((q) => !recent.includes(q)) ?? FALLBACK[level][Math.floor(Math.random() * FALLBACK[level].length)];

  const { data: created, error } = await sb
    .from('couple_questions')
    .insert({ level, text, asked_on: today, [scope.col]: scope.val })
    .select('id, level, text, asked_on')
    .single();
  if (error) {
    // the other phone created today's question at the same moment → use that one
    const { data: again } = await sb.from('couple_questions').select('id, level, text, asked_on').eq(scope.col, scope.val).eq('asked_on', today).maybeSingle();
    return json({ question: again ?? latest });
  }
  const partner = c;
  if (partner) {
    await notify(sb, {
      from: null,
      to: partner.id,
      kind: 'question_new',
      ref: created.id,
      setting: 'questions',
      message: { title: '💬 A new question for you two', body: 'Answer it — you’ll see each other’s replies after', url: '/?tab=together' },
    }).catch(() => null);
  }
  return json({ question: created });
}
