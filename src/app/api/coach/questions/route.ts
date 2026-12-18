// Momo's questions.
// Round 1: the playbook's standard questions for this kind of goal (+ up to 3 goal-specific extras).
// Round 2: 2–4 follow-ups that dig into the gaps the first answers revealed.
import { aiQuota } from '@/lib/server/limits';
import { caller, classifyPrompt, followupPrompt, extraQuestionsSchema, questionsSchema, COACH_SYSTEM, fail, json, type CoachQuestion } from '@/lib/server/coach';
import { playbookFor, guessType } from '@/lib/server/playbooks';
import { askJson, hasGemini } from '@/lib/server/gemini';

export const maxDuration = 60;

const tidy = (qs: CoachQuestion[]) =>
  (qs ?? []).filter((q) => q?.question).slice(0, 4).map((q) => ({ question: q.question, options: (q.options ?? []).slice(0, 5), multi: Boolean(q.multi) }));

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const limited = await aiQuota(who.sb, who.user.id);
  if (limited) return fail(limited, 429);
  const body = await request.json().catch(() => ({}));
  const goal = typeof body.goal === 'string' ? body.goal.trim().slice(0, 300) : '';
  if (goal.length < 3) return fail('Write your goal first');

  // Round 2: follow-ups
  if (body.round === 2) {
    const pb = playbookFor(body.type);
    const answers = (Array.isArray(body.answers) ? body.answers : []).filter((a: { answer?: string }) => a?.answer).slice(0, 16);
    if (!hasGemini() || !answers.length) return json({ questions: [] });
    try {
      const out = await askJson<{ questions: CoachQuestion[] }>({ system: COACH_SYSTEM, prompt: followupPrompt(goal, pb, answers), schema: questionsSchema, budgetMs: 45_000 });
      return json({ questions: tidy(out.questions) });
    } catch (e) {
      console.error(e);
      return json({ questions: [] }); // follow-ups are a bonus; never block the flow
    }
  }

  // Round 1: playbook questions
  let type = guessType(goal);
  let extra: CoachQuestion[] = [];
  if (hasGemini()) {
    try {
      const pbGuess = playbookFor(type);
      const out = await askJson<{ type: string; questions: CoachQuestion[] }>({
        system: COACH_SYSTEM,
        prompt: classifyPrompt(goal, type, pbGuess.core.map((q) => q.question)),
        schema: extraQuestionsSchema,
        budgetMs: 40_000,
      });
      type = playbookFor(out.type).type;
      extra = tidy(out.questions).slice(0, 3);
    } catch (e) {
      console.error(e);
    }
  }
  const pb = playbookFor(type);
  const questions = [...pb.core.map(({ question, options, multi }) => ({ question, options, multi })), ...extra];
  return json({ type: pb.type, label: pb.label, emoji: pb.emoji, questions, sample: !hasGemini() });
}
