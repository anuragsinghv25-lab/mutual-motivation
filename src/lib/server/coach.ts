import 'server-only';
import { admin } from './admin';
import { playbookFor, type Playbook } from './playbooks';

// ───────────────────────── who is calling ─────────────────────────

/** Verifies the caller's Supabase session token, so strangers can't use the Gemini key. */
export async function caller(request: Request) {
  const sb = admin();
  if (!sb) return { error: 'Server not configured' as const };
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return { error: 'Please log in' as const };
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return { error: 'Please log in again' as const };
  const { data: profile } = await sb.from('profiles').select('id, side, display_name').eq('id', data.user.id).maybeSingle();
  if (!profile) return { error: 'Not part of this app' as const };
  return { sb, user: profile as { id: string; side: 'her' | 'him'; display_name: string } };
}

// ───────────────────────── dates (India) ─────────────────────────

export function istToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function weeksBetween(from: string, to: string): number {
  return Math.max(1, Math.ceil((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / (7 * 86_400_000)));
}

// ───────────────────────── shapes ─────────────────────────

export interface CoachQuestion {
  question: string;
  options: string[];
  multi: boolean;
}

export interface PlanTask {
  week: number;
  day: number; // 1–7 within the week
  title: string;
  minutes: number;
  track?: string; // e.g. Skills, Resume & LinkedIn, Applications
}

export interface GapAnalysis {
  headline: string;
  strengths: string[];
  gaps: { area: string; now: string; needed: string; how: string }[];
  first_focus: string;
}

export interface PlanDraft {
  summary: string;
  motivation: string;
  phases: { title: string; why: string; weeks: number }[];
  weeks: { week: number; phase: number; focus: string }[];
  tasks: PlanTask[]; // detailed tasks for the first 2 weeks only
}

export interface ReplanDraft extends PlanDraft {
  message: string;
  keep: string[];
  drop: string[];
  add: string[];
  new_deadline: string; // '' when unchanged
}

// ───────────────────────── JSON schemas for Gemini ─────────────────────────

export const questionsSchema = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          multi: { type: 'boolean' },
        },
        required: ['question', 'options', 'multi'],
      },
    },
  },
  required: ['questions'],
};

const planProps = {
  summary: { type: 'string' },
  motivation: { type: 'string' },
  phases: {
    type: 'array',
    items: {
      type: 'object',
      properties: { title: { type: 'string' }, why: { type: 'string' }, weeks: { type: 'integer' } },
      required: ['title', 'why', 'weeks'],
    },
  },
  weeks: {
    type: 'array',
    items: {
      type: 'object',
      properties: { week: { type: 'integer' }, phase: { type: 'integer' }, focus: { type: 'string' } },
      required: ['week', 'phase', 'focus'],
    },
  },
  tasks: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        week: { type: 'integer' },
        day: { type: 'integer' },
        title: { type: 'string' },
        minutes: { type: 'integer' },
        track: { type: 'string' },
      },
      required: ['week', 'day', 'title', 'minutes', 'track'],
    },
  },
};

export const planSchema = {
  type: 'object',
  properties: planProps,
  required: ['summary', 'motivation', 'phases', 'weeks', 'tasks'],
};

export const replanSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    keep: { type: 'array', items: { type: 'string' } },
    drop: { type: 'array', items: { type: 'string' } },
    add: { type: 'array', items: { type: 'string' } },
    new_deadline: { type: 'string' }, // YYYY-MM-DD, or empty
    ...planProps,
  },
  required: ['message', 'keep', 'drop', 'add', 'summary', 'motivation', 'phases', 'weeks', 'tasks'],
};

export const weekTasksSchema = {
  type: 'object',
  properties: { note: { type: 'string' }, tasks: planProps.tasks },
  required: ['note', 'tasks'],
};

// ───────────────────────── prompts ─────────────────────────

export const COACH_SYSTEM = `You are the app's friendly mascot coach (Momo the fox or Mimi the bunny, depending on the person's side): a warm, practical coach inside a small app that helps people — on their own or with a companion — stay disciplined.
Rules:
- Plain, friendly English. Short sentences. No jargon, no corporate words, never mention "agile" or "sprints".
- Be realistic: respect the hours per week the person gave. Never more than 3 tasks on any day. Rest days are fine.
- Tasks are concrete and finishable in one sitting (10–90 minutes), start with a verb, max ~70 characters.
- Use the person's own words from their answers when explaining "why", so it feels personal.
- Never give medical, legal or financial guarantees. Encourage, don't pressure.`;

export const extraQuestionsSchema = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['job_switch', 'exam', 'skill', 'project', 'habit', 'general'] },
    questions: questionsSchema.properties.questions,
  },
  required: ['type', 'questions'],
};

/** Round 1: confirm the goal type and add up to 3 goal-specific questions the playbook doesn't cover. */
export function classifyPrompt(goal: string, guess: string, core: string[]) {
  return `The person's long-term goal: "${goal}"
Goal types: job_switch, exam, skill, project, habit, general. My guess: ${guess}.
1. "type": the best goal type.
2. "questions": 0–3 extra short questions specific to THIS goal that are NOT already covered by these standard questions:
${core.map((q) => `   - ${q}`).join('\n')}
Do not ask about hours per week or deadline. Each question gets 3–5 short tappable options; "multi": true if several can apply.`;
}

/** Round 2: dig into the gaps their answers revealed. */
export function followupPrompt(goal: string, pb: Playbook, answers: { question: string; answer: string }[]) {
  return `Goal: "${goal}" (${pb.label}).
Their answers so far:
${answers.map((a) => `- ${a.question} → ${a.answer}`).join('\n')}

How a great coach finds the gap: ${pb.gapLens}

Ask 2–4 sharp follow-up questions that dig into the weak spots or unclear parts of THESE answers (e.g. if they said SQL is weak: which parts — joins, aggregations, window functions?). Don't repeat anything already answered. Don't ask about hours or deadline. 3–5 short tappable options each; "multi" when several can apply.`;
}

export const analysisSchema = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    gaps: {
      type: 'array',
      items: {
        type: 'object',
        properties: { area: { type: 'string' }, now: { type: 'string' }, needed: { type: 'string' }, how: { type: 'string' } },
        required: ['area', 'now', 'needed', 'how'],
      },
    },
    first_focus: { type: 'string' },
  },
  required: ['headline', 'strengths', 'gaps', 'first_focus'],
};

export function analysisPrompt(goal: string, pb: Playbook, answers: { question: string; answer: string }[]) {
  return `Goal: "${goal}" (${pb.label}).
Their answers:
${answers.map((a) => `- ${a.question} → ${a.answer}`).join('\n')}

${pb.gapLens}
Return:
- "headline": one honest, encouraging sentence summarising where they stand.
- "strengths": 2–4 things to lean on (from their answers).
- "gaps": the 3–6 most important gaps, each with "area", "now" (where they are, from answers), "needed" (what the target expects), "how" (one line on how to close it).
- "first_focus": the single most useful thing to start with this week.
Be specific to their situation; no generic advice.`;
}

export function planPrompt(p: {
  goal: string;
  answers: { question: string; answer: string }[];
  hoursPerWeek: number;
  totalWeeks: number;
  startDay: string;
  type?: string;
  analysis?: GapAnalysis | null;
}) {
  const pb = playbookFor(p.type);
  const gaps = p.analysis?.gaps?.length
    ? `\nGap analysis they agreed with:\n${p.analysis.gaps.map((g) => `- ${g.area}: now "${g.now}", needed "${g.needed}" → ${g.how}`).join('\n')}\nStrengths: ${(p.analysis.strengths ?? []).join('; ')}\nStart with: ${p.analysis.first_focus}`
    : '';
  return `Goal: "${p.goal}" (${pb.label})
Time available: about ${p.hoursPerWeek} hours per week.
Plan length: exactly ${p.totalWeeks} weeks, starting ${p.startDay} (week 1 day 1 = that date).

Their answers:
${p.answers.map((a) => `- ${a.question} → ${a.answer}`).join('\n')}
${gaps}

${pb.guidance}

Work streams to mix every week (use these names for "track"): ${pb.tracks.join(', ')}.

Build the plan:
1. "phases": 2–6 phases in order. Each has a short title, a one-sentence "why" that uses their own words, and "weeks". Phase weeks must add up to exactly ${p.totalWeeks}.
2. "weeks": one entry for EVERY week 1..${p.totalWeeks}, with "phase" (0-based index into phases) and a one-line "focus" with concrete weekly targets where useful (e.g. "Close SQL joins gap · 5 applications · 1 mock").
3. "tasks": detailed daily tasks for weeks 1 and 2 ONLY, each with a "track" from the list above. "day" 1–7. Max 3 tasks per day. Total minutes per week ≈ ${p.hoursPerWeek * 60}, never more. Week 1 gentle with early wins, aimed at the first focus.
4. "summary": 1–2 sentences. "motivation": one warm sentence using their own reason.`;
}

export function weekGuidance(type?: string) {
  const pb = playbookFor(type);
  return `${pb.guidance}\nUse these names for "track": ${pb.tracks.join(', ')}.`;
}

export function weekPrompt(p: {
  goal: string;
  hoursPerWeek: number;
  weekNo: number;
  focus: string;
  phaseTitle: string;
  lastWeek: { done: number; skipped: number; total: number };
  notes: string;
}) {
  const rate = p.lastWeek.total ? Math.round((p.lastWeek.done / p.lastWeek.total) * 100) : null;
  return `Goal: "${p.goal}". Current phase: "${p.phaseTitle}". This is week ${p.weekNo}; its focus: "${p.focus}".
Time available: about ${p.hoursPerWeek} hours per week.
Last week they finished ${rate === null ? 'no planned tasks yet' : `${p.lastWeek.done} of ${p.lastWeek.total} tasks (${rate}%)`}.
${p.notes}
Adjust kindly: if they finished under 50%, make this week LIGHTER (about 60% of the hours, smaller tasks) and say so warmly. If over 90%, you may make it a little more ambitious.
Return "tasks" for this week only ("week": ${p.weekNo}, "day" 1–7, max 3 per day) and a one-sentence encouraging "note".`;
}

export function replanPrompt(p: {
  goal: string;
  change: string;
  hoursPerWeek: number;
  deadline: string | null;
  today: string;
  totalWeeks: number;
  done: string[];
  remainingPhases: string[];
  progressPct: number;
  type?: string;
}) {
  return `Goal: "${p.goal}". Today is ${p.today}. Current deadline: ${p.deadline ?? 'none'}. Hours per week: ${p.hoursPerWeek}.
Progress so far: ${p.progressPct}% of planned tasks done.
Finished work (always keep, never redo): ${p.done.length ? p.done.slice(-25).join('; ') : 'nothing yet'}.
Remaining phases in the current plan: ${p.remainingPhases.join(' → ') || 'none'}.

WHAT CHANGED (in their words): "${p.change}"

Re-plan the REST of the journey from today. Rules:
- Keep everything already finished; build on it.
- If the change implies a new deadline, put it in "new_deadline" as YYYY-MM-DD, else an empty string.
- The new plan covers exactly ${p.totalWeeks} weeks from today (unless new_deadline changes that — then still return a plan that fits ${p.totalWeeks} weeks; the app will re-check).
- "keep": up to 5 short points of what carries over. "drop": what no longer makes sense. "add": what's new.
- "message": 2 warm sentences explaining the change without blame.
- Then the same plan fields: phases (weeks add up to ${p.totalWeeks}), weeks (every week 1..${p.totalWeeks}), tasks for weeks 1–2 only (max 3/day, each with a "track"), summary, motivation.

${weekGuidance(p.type)}`;
}

// ───────────────────────── plan → rows ─────────────────────────

type Admin = NonNullable<ReturnType<typeof admin>>;

/** Repairs small mistakes from the model so the plan always fits the calendar. */
export function normalisePlan(plan: PlanDraft, totalWeeks: number): PlanDraft {
  let phases = (plan.phases ?? []).filter((p) => p.title).map((p) => ({ ...p, weeks: Math.max(1, Math.round(p.weeks || 1)) }));
  if (!phases.length) phases = [{ title: 'Get going', why: '', weeks: totalWeeks }];
  // make phase weeks add up exactly
  let sum = phases.reduce((a, p) => a + p.weeks, 0);
  while (sum > totalWeeks && phases.some((p) => p.weeks > 1)) {
    const i = phases.findIndex((p) => p.weeks === Math.max(...phases.map((x) => x.weeks)));
    phases[i].weeks -= 1;
    sum -= 1;
  }
  while (sum > totalWeeks && phases.length > 1) {
    phases.pop();
    sum = phases.reduce((a, p) => a + p.weeks, 0);
  }
  if (sum < totalWeeks) phases[phases.length - 1].weeks += totalWeeks - sum;

  // week → phase from the phase lengths; keep the model's focus text when present
  const focusByWeek = new Map((plan.weeks ?? []).map((w) => [w.week, w.focus]));
  const weeks: PlanDraft['weeks'] = [];
  let w = 1;
  phases.forEach((p, i) => {
    for (let k = 0; k < p.weeks; k++, w++) weeks.push({ week: w, phase: i, focus: focusByWeek.get(w) || p.title });
  });

  // max 3 tasks per day, valid days, weeks 1–2 only
  const perDay = new Map<string, number>();
  const tasks = (plan.tasks ?? [])
    .filter((t) => t.title && t.week >= 1 && t.week <= Math.min(2, totalWeeks))
    .map((t) => ({ ...t, day: Math.min(7, Math.max(1, Math.round(t.day || 1))), minutes: Math.min(180, Math.max(5, Math.round(t.minutes || 30))) }))
    .filter((t) => {
      const k = `${t.week}-${t.day}`;
      const n = perDay.get(k) ?? 0;
      perDay.set(k, n + 1);
      return n < 3;
    });

  return { ...plan, phases, weeks, tasks };
}

/** Writes phases, weeks and tasks for one plan version. */
export async function materialise(sb: Admin, p: { goalId: string; userId: string; version: number; startDay: string; plan: PlanDraft }) {
  const { goalId, userId, version, startDay, plan } = p;

  let cursor = 0;
  const phaseRows = plan.phases.map((ph, idx) => {
    const start = addDays(startDay, cursor * 7);
    cursor += ph.weeks;
    return {
      goal_id: goalId,
      user_id: userId,
      version,
      idx,
      title: ph.title,
      why: ph.why,
      start_date: start,
      end_date: addDays(startDay, cursor * 7 - 1),
      status: idx === 0 ? 'active' : 'upcoming',
    };
  });
  const { data: phases, error: e1 } = await sb.from('goal_phases').insert(phaseRows).select('id, idx');
  if (e1 || !phases) throw new Error(`phases: ${e1?.message}`);
  const phaseId = new Map(phases.map((r) => [r.idx as number, r.id as string]));

  const plannedWeeks = new Set(plan.tasks.map((t) => t.week));
  const weekRows = plan.weeks.map((w) => ({
    goal_id: goalId,
    user_id: userId,
    version,
    phase_id: phaseId.get(w.phase) ?? null,
    week_no: w.week,
    start_date: addDays(startDay, (w.week - 1) * 7),
    focus: w.focus,
    planned: plannedWeeks.has(w.week),
  }));
  const { data: weeks, error: e2 } = await sb.from('goal_weeks').insert(weekRows).select('id, week_no');
  if (e2 || !weeks) throw new Error(`weeks: ${e2?.message}`);
  const weekId = new Map(weeks.map((r) => [r.week_no as number, r.id as string]));

  if (plan.tasks.length) {
    const taskRows = plan.tasks.map((t) => ({
      goal_id: goalId,
      user_id: userId,
      version,
      week_id: weekId.get(t.week) ?? null,
      day: addDays(startDay, (t.week - 1) * 7 + (t.day - 1)),
      text: t.title.slice(0, 200),
      minutes: t.minutes,
      track: t.track ? String(t.track).slice(0, 40) : null,
    }));
    let { error: e3 } = await sb.from('goal_tasks').insert(taskRows);
    if (e3 && /track/.test(e3.message)) ({ error: e3 } = await sb.from('goal_tasks').insert(taskRows.map(({ track: _, ...r }) => (void _, r))));
    if (e3) throw new Error(`tasks: ${e3.message}`);
  }
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });
export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });

// ───────────────────────── offline sample (no Gemini key yet) ─────────────────────────

export function sampleQuestions(goal: string): CoachQuestion[] {
  return [
    { question: `What would "done" look like for “${goal.slice(0, 60)}”?`, options: ['A clear result I can show', 'A new habit', 'A job / exam outcome', 'Feeling confident'], multi: false },
    { question: 'Where are you starting from?', options: ['Total beginner', 'Know the basics', 'Halfway there', 'Just need polish'], multi: false },
    { question: 'What usually gets in the way?', options: ['Low energy after work', 'Phone / distractions', 'Not knowing what to do next', 'Losing motivation'], multi: true },
    { question: 'How do you like to learn?', options: ['Videos', 'Reading', 'Practice problems', 'Building something'], multi: true },
  ];
}

export function samplePlan(goal: string, totalWeeks: number): PlanDraft {
  const a = Math.max(1, Math.round(totalWeeks * 0.3));
  const b = Math.max(1, Math.round(totalWeeks * 0.45));
  const c = Math.max(1, totalWeeks - a - b);
  const phases = [
    { title: 'Find your footing', why: 'Small wins first, so the habit sticks.', weeks: a },
    { title: 'Build the core', why: 'This is where most of the real progress happens.', weeks: b },
    { title: 'Polish and prove it', why: 'Turn the work into something you can show.', weeks: c },
  ];
  const tasks: PlanTask[] = [];
  for (let w = 1; w <= Math.min(2, totalWeeks); w++)
    for (const d of [1, 2, 4, 5, 6])
      tasks.push({ week: w, day: d, title: d === 6 ? 'Review the week and note one win' : `Work on “${goal.slice(0, 40)}” — step ${w}.${d}`, minutes: 30 });
  return normalisePlan(
    {
      summary: `A ${totalWeeks}-week path in three phases. (Sample plan: add a Gemini key for a real, personal one.)`,
      motivation: 'Tiny steps, every day. You’ve got this.',
      phases,
      weeks: [],
      tasks,
    },
    totalWeeks,
  );
}
