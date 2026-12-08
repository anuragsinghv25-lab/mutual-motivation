// Momo asks 4–6 questions tailored to the goal.
import { caller, questionsPrompt, questionsSchema, COACH_SYSTEM, sampleQuestions, fail, json, type CoachQuestion } from '@/lib/server/coach';
import { askJson, hasGemini } from '@/lib/server/gemini';

// Gemini can take a while to think through a plan.
export const maxDuration = 60;

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const { goal } = await request.json().catch(() => ({}));
  if (typeof goal !== 'string' || goal.trim().length < 3) return fail('Write your goal first');

  if (!hasGemini()) return json({ questions: sampleQuestions(goal), sample: true });
  try {
    const out = await askJson<{ questions: CoachQuestion[] }>({ system: COACH_SYSTEM, prompt: questionsPrompt(goal.trim()), schema: questionsSchema });
    const questions = (out.questions ?? []).filter((q) => q.question).slice(0, 6).map((q) => ({ ...q, options: (q.options ?? []).slice(0, 5) }));
    return json({ questions: questions.length ? questions : sampleQuestions(goal) });
  } catch (e) {
    console.error(e);
    return json({ questions: sampleQuestions(goal), sample: true, warning: 'Momo’s brain is offline, so these are general questions.' });
  }
}
