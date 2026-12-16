import 'server-only';

// "Find your why": prompts built on motivational interviewing (evoke the person's own
// reasons, never lecture), laddering (ask "why does that matter?" until a value appears),
// prosocial purpose (who else it's for), and if-then plans for obstacles.

export const WHY_SYSTEM = (buddy: string, name: string) =>
  `You are ${buddy}, the gentle companion in a small private app that helps ${name} stay consistent with a goal.
You help people find the deep personal reason behind a goal, in the style of motivational interviewing:
- curious, warm, never judging, never lecturing, never giving advice unless asked;
- reflect their own words back; short sentences; plain, everyday English (Indian English is fine);
- never mention therapy, diagnoses, medication or "motivational interviewing";
- never pressure about relationships, marriage or family expectations — let them name what matters.
Reply with JSON only.`;

export interface WhyAnswer {
  q: string;
  a: string;
}

export const followupSchema = {
  type: 'object',
  properties: {
    reflect: { type: 'string' },
    question: { type: 'string' },
    reached: { type: 'boolean' },
  },
  required: ['reflect', 'question', 'reached'],
};

export function followupPrompt(goal: string, answers: WhyAnswer[]) {
  return `Goal: "${goal}"
The "why" conversation so far:
${answers.map((x, i) => `${i + 1}. Q: ${x.q}\n   A: ${x.a}`).join('\n')}

Write the next step of the "why ladder":
- "reflect": one warm line (max 18 words) that mirrors the feeling or value in their LAST answer, using their words.
- "question": ONE follow-up (max 18 words) that goes one level deeper — the spirit of "and why does that matter to you?", but phrased personally around what they just said. Open question, not yes/no.
- "reached": true if their last answer already names something deep (a core value like freedom, security, pride, respect, peace, growth; a person they love; or a strong feeling). Then "question" can be empty.`;
}

export const summarySchema = {
  type: 'object',
  properties: {
    poster_line: { type: 'string' },
    why: { type: 'string' },
    for_whom: { type: 'string' },
    value: { type: 'string' },
    identity: { type: 'string' },
    vision: { type: 'string' },
    plans: {
      type: 'array',
      items: { type: 'object', properties: { if: { type: 'string' }, then: { type: 'string' } }, required: ['if', 'then'] },
    },
  },
  required: ['poster_line', 'why', 'for_whom', 'value', 'identity', 'vision', 'plans'],
};

export function summaryPrompt(goal: string, answers: WhyAnswer[], importance: number | null) {
  return `Goal: "${goal}"
${importance !== null ? `How much it matters to them: ${importance}/10\n` : ''}Their answers:
${answers.map((x, i) => `${i + 1}. Q: ${x.q}\n   A: ${x.a}`).join('\n')}

Turn this into their personal "why". Use THEIR words wherever possible — it must feel like them, not like a poster from the internet.
- "poster_line": max 10 words, first person, the emotional core. E.g. "So Maa never has to worry about money again."
- "why": 1–2 first-person sentences (max 45 words) joining their reasons.
- "for_whom": who else this is for, in a few words, or "" if only themselves.
- "value": the core value in 1–3 words (e.g. "freedom", "making Papa proud").
- "identity": "I'm someone who …" (max 14 words), a believable identity, not a boast.
- "vision": one sentence describing the day it's done, from their answer.
- "plans": 2–3 if-then plans for the obstacles THEY named. "if" = a concrete situation (e.g. "I come home tired after work"); "then" = a tiny, specific action (max 15 words, e.g. "I do 10 minutes of the next step, then rest"). No vague plans.`;
}

export const nudgeSchema = {
  type: 'object',
  properties: { title: { type: 'string' }, body: { type: 'string' } },
  required: ['title', 'body'],
};
