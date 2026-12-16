'use client';

import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, ArrowLeft01Icon, Cancel01Icon, RefreshIcon, Target02Icon } from '@hugeicons/core-free-icons';
import Mascot from '../Mascot';
import SpringCheck from '../bits/SpringCheck';
import SquishSwitch from '../bits/SquishSwitch';
import { Card, Label } from '../ui';
import { THEMES, type Mode } from '@/lib/theme';
import { istDay } from '@/lib/supabase';
import { coach, useGoals, type CoachQuestion, type GapAnalysis, type GoalView, type PlanDraft, type ReplanDraft } from '@/lib/goals';
import { WhyFlow, WhyPoster, WhySection } from '../Why';
import { useWhys } from '@/lib/why';

type Side = Exclude<Mode, 'neutral'>;

function fmtDate(d: string | null) {
  if (!d) return '';
  return new Date(`${d}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function addDays(d: string, n: number) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

/* ───────────────────────── screen ───────────────────────── */

export default function Goals({ mode, userId }: { mode: Side; userId: string | null }) {
  const g = useGoals();
  const buddy = THEMES[mode].companion;
  const [openId, setOpenId] = useState<string | null>(null);
  const [wizard, setWizard] = useState(false);
  const [whyFor, setWhyFor] = useState<string | null>(null);
  const open = g.mine.find((x) => x.id === openId) ?? null;
  const active = g.mine.filter((x) => x.status !== 'archived');
  const whys = useWhys(userId, g.mine[0]?.id);
  const posters = active.filter((x) => x.status === 'active').flatMap((goal) => {
    const why = whys.byGoal(goal.id);
    return why ? [{ goal, why }] : [];
  });
  const whyGoal = whyFor ? (g.mine.find((x) => x.id === whyFor) ?? null) : null;

  return (
    <div className="flex flex-col gap-4">
      <AnimatePresence mode="wait">
        {open ? (
          <motion.div key="detail" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
            <GoalDetail mode={mode} goal={open} whys={whys} onBack={() => setOpenId(null)} />
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-4">
            <div className="flex items-end justify-between pt-2">
              <div className="text-[34px] font-extrabold leading-none tracking-tight">Goals</div>
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={() => setWizard(true)}
                className="flex items-center gap-1 rounded-full bg-[var(--mm-primary)] px-4 py-2 text-sm font-bold text-white"
              >
                <HugeiconsIcon icon={Add01Icon} size={16} /> New goal
              </motion.button>
            </div>

            {g.weekNote && <div className="mm-chip self-start">🗓 {g.weekNote}</div>}

            <WhyPoster mode={mode} items={posters} whys={whys} onOpenGoal={setOpenId} />

            {!g.ready && <div className="py-10 text-center text-sm text-[var(--mm-soft)]">Loading…</div>}
            {g.ready && active.length === 0 && (
              <Card>
                <div className="flex flex-col items-center py-4 text-center">
                  <Mascot mode={mode} mood="wave" size={110} />
                  <div className="mt-3 text-lg font-extrabold">What&apos;s the big thing?</div>
                  <p className="mt-1 max-w-[260px] text-sm text-[var(--mm-soft)]">Write one long-term goal. {buddy} asks a few questions and breaks it into tiny daily steps.</p>
                  <button onClick={() => setWizard(true)} className="mt-4 rounded-full bg-[var(--mm-primary)] px-6 py-3 font-bold text-white">
                    Start a goal
                  </button>
                </div>
              </Card>
            )}
            {active.map((goal, i) => (
              <div key={goal.id} className="flex flex-col gap-2">
                <GoalCard goal={goal} delay={i * 0.05} onOpen={() => setOpenId(goal.id)} />
                {whys.ready && !whys.byGoal(goal.id) && goal.status === 'active' && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setWhyFor(goal.id)}
                    className="flex items-center gap-3 rounded-[20px] border-2 border-dashed border-[var(--mm-primary)] px-4 py-3 text-left"
                  >
                    <span className="text-xl">✨</span>
                    <span className="flex-1">
                      <span className="block text-sm font-extrabold">Find your why for this goal</span>
                      <span className="block text-[11px] text-[var(--mm-soft)]">5 minutes with {buddy} · powers your poster and reminders</span>
                    </span>
                    <span className="font-bold text-[var(--mm-primary-ink)]">→</span>
                  </motion.button>
                )}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {wizard && (
          <NewGoalWizard
            mode={mode}
            onClose={() => setWizard(false)}
            onDone={(id) => {
              setWizard(false);
              setOpenId(id);
              setWhyFor(id);
            }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>{whyGoal && <WhyFlow mode={mode} goal={whyGoal} whys={whys} onClose={() => setWhyFor(null)} />}</AnimatePresence>
    </div>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

export function ProgressRing({ value, size = 56, color = 'var(--mm-primary)' }: { value: number; size?: number; color?: string }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--mm-primary-soft)" strokeWidth="6" fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={{ duration: 1 }}
        />
      </svg>
      <span className="text-xs font-extrabold">{value}%</span>
    </div>
  );
}

export function GoalCard({ goal, onOpen, delay = 0, color }: { goal: GoalView; onOpen?: () => void; delay?: number; color?: string }) {
  const phaseNo = goal.currentPhase ? goal.currentPhase.idx + 1 : 1;
  return (
    <motion.button
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      whileTap={onOpen ? { scale: 0.98 } : undefined}
      onClick={onOpen}
      disabled={!onOpen}
      className="mm-card flex w-full items-center gap-4 p-4 text-left"
    >
      <ProgressRing value={goal.progress} color={color} />
      <div className="min-w-0 flex-1">
        <div className="font-extrabold leading-snug">{goal.title}</div>
        <div className="mt-1 text-xs font-semibold text-[var(--mm-soft)]">
          Phase {phaseNo} of {goal.phases.length || 1}
          {goal.currentPhase ? ` · ${goal.currentPhase.title}` : ''}
        </div>
        {goal.status === 'paused' && <span className="mm-chip mt-2 inline-block">paused</span>}
      </div>
    </motion.button>
  );
}

function Overlay({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      className="fixed inset-0 z-50 overflow-y-auto bg-[var(--mm-bg)]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col px-5 pb-10 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm font-bold text-[var(--mm-soft)]">{title}</div>
          <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]">
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        </div>
        {children}
      </div>
    </motion.div>
  );
}

function Thinking({ mode, text }: { mode: Side; text: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
      <Mascot mode={mode} mood="focus" size={170} scene />
      <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.6 }} className="mt-4 text-lg font-extrabold">
        {text}
      </motion.div>
      <div className="mt-2 text-xs text-[var(--mm-soft)]">Big plans can take up to a minute. Keep the app open.</div>
    </div>
  );
}

function Chip({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`rounded-2xl px-4 py-3 text-left text-sm font-bold transition-colors ${on ? 'bg-[var(--mm-primary)] text-white' : 'bg-[var(--mm-card)] text-[var(--mm-ink)] border border-[var(--mm-line)]'}`}
    >
      {children}
    </motion.button>
  );
}

function PlanPreview({ plan, startDay }: { plan: PlanDraft; startDay: string }) {
  const week1 = plan.tasks.filter((t) => t.week === 1);
  const startWeek = plan.phases.map((_, i) => plan.phases.slice(0, i).reduce((a, p) => a + p.weeks, 0));
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <p className="text-[15px] leading-relaxed">{plan.summary}</p>
        <p className="mt-3 rounded-2xl bg-[var(--mm-primary-soft)] p-3 text-sm font-semibold text-[var(--mm-primary-ink)]">💛 {plan.motivation}</p>
      </Card>
      <Card>
        <Label>The path</Label>
        <ol className="mt-3 flex flex-col">
          {plan.phases.map((p, i) => {
            const from = addDays(startDay, startWeek[i] * 7);
            return (
              <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                <div className="flex flex-col items-center">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--mm-primary)] text-xs font-extrabold text-white">{i + 1}</span>
                  {i < plan.phases.length - 1 && <span className="mt-1 w-0.5 flex-1 bg-[var(--mm-line)]" />}
                </div>
                <div className="pb-1">
                  <div className="font-extrabold">{p.title}</div>
                  <div className="text-xs font-semibold text-[var(--mm-soft)]">
                    {p.weeks} week{p.weeks > 1 ? 's' : ''} · from {fmtDate(from)}
                  </div>
                  {p.why && <div className="mt-1 text-sm text-[var(--mm-soft)]">{p.why}</div>}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
      <Card>
        <Label>Week 1 · gentle start</Label>
        <ul className="mt-3 flex flex-col gap-2">
          {week1.map((t, i) => (
            <li key={i} className="flex items-center justify-between gap-3 text-sm">
              <span>
                <span className="mr-2 font-bold text-[var(--mm-soft)]">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][(new Date(`${addDays(startDay, t.day - 1)}T12:00:00`).getDay() + 6) % 7]}</span>
                {t.title}
                {t.track && <TrackTag track={t.track} />}
              </span>
              <span className="shrink-0 text-xs font-semibold text-[var(--mm-soft)]">{t.minutes}m</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

export function TrackTag({ track }: { track: string }) {
  return (
    <span className="ml-2 inline-block rounded-full bg-[var(--mm-accent-soft)] px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--mm-accent)' }}>
      {track}
    </span>
  );
}

function GapReview({
  analysis,
  removed,
  onToggle,
}: {
  analysis: GapAnalysis;
  removed: Set<number>;
  onToggle: (i: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl bg-[var(--mm-primary-soft)] p-4 text-[15px] font-semibold text-[var(--mm-primary-ink)]">{analysis.headline}</div>
      {analysis.strengths.length > 0 && (
        <Card>
          <Label>Your strengths</Label>
          <ul className="mt-2 flex flex-col gap-1">
            {analysis.strengths.map((x, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <span>💪</span>
                {x}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card>
        <Label>The gaps to close · tap ✕ if one doesn’t fit</Label>
        <ul className="mt-3 flex flex-col gap-3">
          {analysis.gaps.map((g, i) => (
            <li key={i} className={`rounded-2xl border border-[var(--mm-line)] p-3 transition-opacity ${removed.has(i) ? 'opacity-35' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div className={`font-extrabold ${removed.has(i) ? 'line-through' : ''}`}>{g.area}</div>
                <button onClick={() => onToggle(i)} aria-label={removed.has(i) ? 'Keep' : 'Remove'} className="text-xs font-bold text-[var(--mm-soft)]">
                  {removed.has(i) ? 'undo' : '✕'}
                </button>
              </div>
              <div className="mt-1 text-xs text-[var(--mm-soft)]">
                Now: {g.now} → Needed: {g.needed}
              </div>
              <div className="mt-1 text-sm">↳ {g.how}</div>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <Label>Start here</Label>
        <div className="mt-1 font-bold">{analysis.first_focus}</div>
      </Card>
    </div>
  );
}

/* ───────────────────────── demo-mode samples (no server) ───────────────────────── */

function localQuestions(goal: string): CoachQuestion[] {
  return [
    { question: `What would "done" look like for “${goal.slice(0, 50)}”?`, options: ['A result I can show', 'A new habit', 'A job / exam outcome', 'Feeling confident'], multi: false },
    { question: 'Where are you starting from?', options: ['Total beginner', 'Know the basics', 'Halfway there', 'Just need polish'], multi: false },
    { question: 'What usually gets in the way?', options: ['Low energy after work', 'Phone / distractions', 'Not knowing what’s next', 'Losing motivation'], multi: true },
  ];
}
function localPlan(goal: string, weeks: number): PlanDraft {
  const a = Math.max(1, Math.round(weeks * 0.3));
  const b = Math.max(1, Math.round(weeks * 0.45));
  const c = Math.max(1, weeks - a - b);
  const phases = [
    { title: 'Find your footing', why: 'Small wins first, so the habit sticks.', weeks: a },
    { title: 'Build the core', why: 'Most of the real progress happens here.', weeks: b },
    { title: 'Polish and prove it', why: 'Turn the work into something you can show.', weeks: c },
  ];
  const ws: PlanDraft['weeks'] = [];
  let w = 1;
  phases.forEach((p, i) => {
    for (let k = 0; k < p.weeks; k++) ws.push({ week: w++, phase: i, focus: p.title });
  });
  const tasks = [1, 2].flatMap((wk) => [1, 2, 4, 5, 6].map((d) => ({ week: wk, day: d, title: d === 6 ? 'Review the week, note one win' : `Step ${wk}.${d} towards “${goal.slice(0, 30)}”`, minutes: 30 })));
  return { summary: `A ${weeks}-week path in three phases (demo plan).`, motivation: 'Tiny steps, every day.', phases, weeks: ws, tasks };
}

/* ───────────────────────── new goal wizard ───────────────────────── */

const EXAMPLES = ['Switch to a new job', 'Crack an exam', 'Learn a new skill', 'Build a side project'];
const HOURS = [3, 5, 8, 12, 20];
const MONTHS = [1, 3, 6, 12];

function NewGoalWizard({ mode, onClose, onDone }: { mode: Side; onClose: () => void; onDone: (goalId: string) => void }) {
  const g = useGoals();
  const t = THEMES[mode];
  const buddy = t.companion;
  const [step, setStep] = useState<'goal' | 'questions' | 'time' | 'analysis' | 'plan'>('goal');
  const [goalType, setGoalType] = useState<string>('general');
  const [typeLabel, setTypeLabel] = useState<string | null>(null);
  const [round2Done, setRound2Done] = useState(false);
  const [analysis, setAnalysis] = useState<GapAnalysis | null>(null);
  const [removedGaps, setRemovedGaps] = useState<Set<number>>(new Set());
  const [extraNote, setExtraNote] = useState('');
  const [goal, setGoal] = useState('');
  const [why, setWhy] = useState('');
  const [questions, setQuestions] = useState<CoachQuestion[]>([]);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<Record<number, string[]>>({});
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [hours, setHours] = useState(5);
  const [months, setMonths] = useState<number | null>(3);
  const [date, setDate] = useState('');
  const [plan, setPlan] = useState<{ plan: PlanDraft; startDay: string; deadline: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [share, setShare] = useState(false);

  const deadline = date || addDays(istDay(), (months ?? 3) * 30);
  const answers = () => {
    const list = questions
      .map((q, i) => ({ question: q.question, answer: [...(picked[i] ?? []), typed[i]?.trim()].filter(Boolean).join(', ') }))
      .filter((a) => a.answer);
    if (why.trim()) list.unshift({ question: 'Why does this matter to you?', answer: why.trim() });
    if (extraNote.trim()) list.push({ question: `Anything else ${buddy} should know?`, answer: extraNote.trim() });
    return list;
  };

  const askQuestions = async () => {
    setStep('questions');
    setBusy(`${buddy} is thinking of a few questions…`);
    setError(null);
    if (!g.live) {
      setQuestions(localQuestions(goal));
      setBusy(null);
      return;
    }
    const r = await coach<{ questions: CoachQuestion[]; type: string; label: string; emoji: string }>('questions', { goal });
    setBusy(null);
    if (r.error) return setError(r.error);
    if (r.warning || r.sample) setNote(r.warning ?? 'No Gemini key yet, so these are general questions.');
    setGoalType(r.type);
    setTypeLabel(`${r.emoji} ${r.label} plan`);
    setQuestions(r.questions);
    setRound2Done(false);
    setQi(0);
  };

  // After the first round, Momo digs into the gaps your answers revealed.
  const nextQuestion = async () => {
    if (qi < questions.length - 1) return setQi(qi + 1);
    if (g.live && !round2Done) {
      setRound2Done(true);
      setBusy(`${buddy} is looking at your answers…`);
      const r = await coach<{ questions: CoachQuestion[] }>('questions', { goal, type: goalType, round: 2, answers: answers() });
      setBusy(null);
      if (!r.error && r.questions?.length) {
        setQuestions((qs) => [...qs, ...r.questions]);
        setNote('A few follow-ups based on what you said 👇');
        return setQi(qi + 1);
      }
    }
    setStep('time');
  };

  const analyse = async () => {
    if (!g.live) {
      setStep('analysis');
      setAnalysis({
        headline: `Demo: with the Gemini key, ${buddy} reads your answers and shows exactly where you stand.`,
        strengths: ['Strong base to build on', 'Clear reason why'],
        gaps: [
          { area: 'Core skill depth', now: 'Basics', needed: 'Confident, hands-on', how: '20 minutes of practice a day' },
          { area: 'Proof of work', now: 'Nothing to show yet', needed: '1–2 solid examples', how: 'One small project by week 4' },
        ],
        first_focus: 'One small win this week to build momentum.',
      });
      return;
    }
    setStep('analysis');
    setBusy(`${buddy} is finding your gaps…`);
    setError(null);
    const r = await coach<{ analysis: GapAnalysis | null }>('analyze', { goal, type: goalType, answers: answers() });
    setBusy(null);
    if (r.error || !r.analysis) {
      if (r.warning) setNote(r.warning);
      return void buildPlan();
    }
    setAnalysis(r.analysis);
    setRemovedGaps(new Set());
  };

  const agreedAnalysis = (): GapAnalysis | null =>
    analysis ? { ...analysis, gaps: analysis.gaps.filter((_, i) => !removedGaps.has(i)) } : null;

  const buildPlan = async (fb = '') => {
    setStep('plan');
    setBusy(`${buddy} is building your path…`);
    setError(null);
    const weeks = Math.max(1, Math.min(52, Math.ceil((Date.parse(deadline) - Date.parse(istDay())) / (7 * 86_400_000))));
    if (!g.live) {
      setPlan({ plan: localPlan(goal, weeks), startDay: istDay(), deadline });
      setBusy(null);
      return;
    }
    const r = await coach<{ plan: PlanDraft; startDay: string; deadline: string }>('plan', {
      goal,
      answers: answers(),
      hoursPerWeek: hours,
      deadline,
      feedback: fb,
      type: goalType,
      analysis: agreedAnalysis(),
    });
    setBusy(null);
    if (r.error) return setError(r.error);
    if (r.sample) setNote('This is a sample plan — add the Gemini key in Vercel for a real, personal one.');
    setPlan({ plan: r.plan, startDay: r.startDay, deadline: r.deadline });
  };

  const accept = async () => {
    if (!plan) return;
    setBusy('Saving your plan…');
    if (!g.live) {
      const id = g.applyLocal({ title: goal, plan: plan.plan, deadline: plan.deadline, hours });
      setBusy(null);
      return onDone(id);
    }
    const r = await coach<{ goalId: string }>('commit', {
      mode: 'new',
      goal,
      why,
      answers: answers(),
      hoursPerWeek: hours,
      deadline: plan.deadline,
      plan: plan.plan,
      shared: share,
      type: goalType,
      analysis: agreedAnalysis(),
    });
    setBusy(null);
    if (r.error) return setError(r.error);
    await g.refresh();
    onDone(r.goalId);
  };

  const q = questions[qi];

  return (
    <Overlay onClose={onClose} title="New goal">
      {busy ? (
        <Thinking mode={mode} text={busy} />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={`${step}-${qi}`} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="flex flex-1 flex-col gap-4">
            {error && <div className="rounded-2xl bg-[var(--mm-primary-soft)] p-3 text-sm font-bold text-[var(--mm-primary-ink)]">{error}</div>}
            {note && step !== 'goal' && <div className="mm-chip self-start">{note}</div>}

            {step === 'goal' && (
              <>
                <div className="flex items-center gap-3">
                  <Mascot mode={mode} mood="wave" size={72} float={false} />
                  <div className="text-2xl font-extrabold leading-tight">What&apos;s your big goal, {t.user}?</div>
                </div>
                <textarea
                  autoFocus
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  rows={3}
                  placeholder="e.g. Switch to a product analyst role by June"
                  className="resize-none rounded-2xl bg-[var(--mm-card)] p-4 text-lg font-semibold outline-none border border-[var(--mm-line)] placeholder:text-[var(--mm-soft)]"
                />
                <div className="flex flex-wrap gap-2">
                  {EXAMPLES.map((e) => (
                    <button key={e} onClick={() => setGoal(e)} className="mm-chip">
                      {e}
                    </button>
                  ))}
                </div>
                <div>
                  <div className="mb-2 text-sm font-bold">Why does it matter to you? <span className="font-normal text-[var(--mm-soft)]">(optional)</span></div>
                  <input
                    value={why}
                    onChange={(e) => setWhy(e.target.value)}
                    placeholder={`${buddy} will remind you of this on hard days`}
                    className="h-12 w-full rounded-2xl bg-[var(--mm-card)] px-4 outline-none border border-[var(--mm-line)] placeholder:text-[var(--mm-soft)]"
                  />
                </div>
                <div className="flex-1" />
                <button disabled={goal.trim().length < 3} onClick={() => void askQuestions()} className="h-14 rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white disabled:opacity-40">
                  Next
                </button>
              </>
            )}

            {step === 'questions' && q && (
              <>
                {typeLabel && <div className="mm-chip self-start">{typeLabel}</div>}
                <div className="flex gap-1.5">
                  {questions.map((_, k) => (
                    <span key={k} className="h-1.5 flex-1 rounded-full" style={{ background: k <= qi ? 'var(--mm-primary)' : 'var(--mm-line)' }} />
                  ))}
                </div>
                <div className="text-2xl font-extrabold leading-snug">{q.question}</div>
                <div className="text-xs font-semibold text-[var(--mm-soft)]">{q.multi ? 'Pick any that fit' : 'Pick one'} · or type your own</div>
                <div className="flex flex-col gap-2">
                  {q.options.map((o) => {
                    const on = (picked[qi] ?? []).includes(o);
                    return (
                      <Chip
                        key={o}
                        on={on}
                        onClick={() =>
                          setPicked((p) => ({
                            ...p,
                            [qi]: q.multi ? (on ? (p[qi] ?? []).filter((x) => x !== o) : [...(p[qi] ?? []), o]) : on ? [] : [o],
                          }))
                        }
                      >
                        {o}
                      </Chip>
                    );
                  })}
                </div>
                <input
                  value={typed[qi] ?? ''}
                  onChange={(e) => setTyped((x) => ({ ...x, [qi]: e.target.value }))}
                  placeholder="In my own words…"
                  className="h-12 rounded-2xl bg-[var(--mm-card)] px-4 outline-none border border-[var(--mm-line)] placeholder:text-[var(--mm-soft)]"
                />
                <div className="flex-1" />
                <div className="flex gap-2">
                  <button onClick={() => (qi === 0 ? setStep('goal') : setQi(qi - 1))} className="h-14 flex-1 rounded-full bg-[var(--mm-primary-soft)] font-bold text-[var(--mm-primary-ink)]">
                    Back
                  </button>
                  <button onClick={() => void nextQuestion()} className="h-14 flex-[2] rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white">
                    {(picked[qi]?.length || typed[qi]?.trim()) ? 'Next' : 'Skip'}
                  </button>
                </div>
              </>
            )}

            {step === 'time' && (
              <>
                <div className="text-2xl font-extrabold">Be honest: how many hours a week?</div>
                <div className="flex flex-wrap gap-2">
                  {HOURS.map((h) => (
                    <Chip key={h} on={hours === h} onClick={() => setHours(h)}>
                      {h} hrs
                    </Chip>
                  ))}
                </div>
                <div className="mt-4 text-2xl font-extrabold">By when?</div>
                <div className="flex flex-wrap gap-2">
                  {MONTHS.map((m) => (
                    <Chip key={m} on={!date && months === m} onClick={() => { setMonths(m); setDate(''); }}>
                      {m === 12 ? '1 year' : `${m} month${m > 1 ? 's' : ''}`}
                    </Chip>
                  ))}
                </div>
                <label className="flex items-center gap-3 text-sm font-semibold text-[var(--mm-soft)]">
                  or a date
                  <input
                    type="date"
                    min={addDays(istDay(), 7)}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-11 rounded-xl bg-[var(--mm-card)] px-3 text-[var(--mm-ink)] outline-none border border-[var(--mm-line)]"
                  />
                </label>
                <div className="flex-1" />
                <div className="flex gap-2">
                  <button onClick={() => setStep('questions')} className="h-14 flex-1 rounded-full bg-[var(--mm-primary-soft)] font-bold text-[var(--mm-primary-ink)]">
                    Back
                  </button>
                  <button onClick={() => void analyse()} className="h-14 flex-[2] rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white">
                    {g.live ? 'Find my gaps ✨' : 'Build my plan ✨'}
                  </button>
                </div>
              </>
            )}

            {step === 'analysis' && analysis && (
              <>
                <div className="text-2xl font-extrabold leading-snug">Here&apos;s where you stand</div>
                <GapReview
                  analysis={analysis}
                  removed={removedGaps}
                  onToggle={(i) =>
                    setRemovedGaps((s) => {
                      const n = new Set(s);
                      if (n.has(i)) n.delete(i);
                      else n.add(i);
                      return n;
                    })
                  }
                />
                <input
                  value={extraNote}
                  onChange={(e) => setExtraNote(e.target.value)}
                  placeholder={`Anything ${buddy} missed? (optional)`}
                  className="h-12 rounded-2xl bg-[var(--mm-card)] px-4 outline-none border border-[var(--mm-line)] placeholder:text-[var(--mm-soft)]"
                />
                <div className="flex gap-2">
                  <button onClick={() => setStep('time')} className="h-14 flex-1 rounded-full bg-[var(--mm-primary-soft)] font-bold text-[var(--mm-primary-ink)]">
                    Back
                  </button>
                  <button onClick={() => void buildPlan()} className="h-14 flex-[2] rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white">
                    Build my plan ✨
                  </button>
                </div>
              </>
            )}

            {step === 'plan' && plan && (
              <>
                <div className="text-2xl font-extrabold leading-snug">{goal}</div>
                <div className="text-xs font-semibold text-[var(--mm-soft)]">
                  {hours} hrs/week · until {fmtDate(plan.deadline)}
                </div>
                <PlanPreview plan={plan.plan} startDay={plan.startDay} />
                <Card>
                  <Label>Not quite right?</Label>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['Make it lighter', 'Make it harder', 'More practice, less theory'].map((f) => (
                      <button key={f} onClick={() => void buildPlan(f)} className="mm-chip">
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder={`Or tell ${buddy}…`}
                      className="h-11 flex-1 rounded-xl bg-[var(--mm-primary-soft)] px-3 text-sm outline-none placeholder:text-[var(--mm-soft)]"
                    />
                    <button disabled={!feedback.trim()} onClick={() => void buildPlan(feedback)} className="rounded-xl bg-[var(--mm-primary)] px-4 text-sm font-bold text-white disabled:opacity-40">
                      Redo
                    </button>
                  </div>
                </Card>
                <div className="flex items-center justify-between px-1">
                  <span className="text-sm font-semibold">Include in progress sharing with {t.partner}</span>
                  <SquishSwitch checked={share} onChange={setShare} trackColor="var(--mm-line)" trackOnColor="var(--mm-primary)" thumbColor="#fff" thumbOnColor="#fff" ariaLabel="Share goal" width={50} height={30} />
                </div>
                <button onClick={() => void accept()} className="h-14 rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white">
                  Looks good, let&apos;s start!
                </button>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </Overlay>
  );
}

/* ───────────────────────── goal detail ───────────────────────── */

function GoalDetail({ mode, goal, whys, onBack }: { mode: Side; goal: GoalView; whys: ReturnType<typeof useWhys>; onBack: () => void }) {
  const g = useGoals();
  const t = THEMES[mode];
  const [replan, setReplan] = useState(false);
  const today = istDay();
  const week = goal.currentWeek;
  const weekTasks = week ? goal.tasks.filter((x) => x.day >= week.start_date && x.day <= addDays(week.start_date, 6)) : [];

  return (
    <div className="flex flex-col gap-4">
      <button onClick={onBack} className="flex items-center gap-1 self-start pt-2 text-sm font-bold text-[var(--mm-soft)]">
        <HugeiconsIcon icon={ArrowLeft01Icon} size={18} /> Goals
      </button>

      <div className="flex items-center gap-4">
        <ProgressRing value={goal.progress} size={72} />
        <div className="min-w-0 flex-1">
          <div className="text-xl font-extrabold leading-snug">{goal.title}</div>
          <div className="text-xs font-semibold text-[var(--mm-soft)]">
            until {fmtDate(goal.deadline)} · {goal.hours_per_week} hrs/week · {goal.doneCount} steps done
            {goal.version > 1 ? ` · plan v${goal.version}` : ''}
          </div>
        </div>
      </div>

      {goal.motivation && !whys.byGoal(goal.id) && <div className="rounded-2xl bg-[var(--mm-primary-soft)] p-4 text-[15px] font-semibold text-[var(--mm-primary-ink)]">💛 {goal.motivation}</div>}
      <WhySection mode={mode} goal={goal} whys={whys} />

      {goal.analysis?.gaps?.length ? (
        <Card>
          <Label>Gaps you&apos;re closing</Label>
          <ul className="mt-2 flex flex-col gap-2">
            {goal.analysis.gaps.map((x, i) => (
              <li key={i} className="text-sm">
                <span className="font-bold">{x.area}</span> <span className="text-[var(--mm-soft)]">· {x.how}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {/* This week */}
      <Card>
        <div className="flex items-center justify-between">
          <Label>This week{week ? ` · week ${week.week_no}` : ''}</Label>
          {week && <span className="text-xs font-semibold text-[var(--mm-soft)]">{fmtDate(week.start_date)}</span>}
        </div>
        {week && <div className="mt-1 font-extrabold">{week.focus}</div>}
        <div className="mt-3 flex flex-col gap-3">
          {weekTasks.length === 0 && <p className="text-sm text-[var(--mm-soft)]">{week && !week.planned ? `${THEMES[mode].companion} is planning this week…` : 'Nothing planned this week.'}</p>}
          {weekTasks.map((x) => (
            <div key={x.id} className={`flex items-center justify-between gap-2 ${x.day < today && x.status !== 'done' ? 'opacity-50' : ''}`}>
              <div className="min-w-0">
              <SpringCheck
                label={x.text}
                checked={x.status === 'done'}
                onChange={(d) => void g.toggleTask(x.id, d)}
                color="var(--mm-ink)"
                fillColor="var(--mm-primary)"
                checkColor="#ffffff"
                fontSize={15}
                boxSize={24}
                boxRadius={mode === 'her' ? 8 : 6}
              />
              {x.track && (
                <div className="ml-8">
                  <TrackTag track={x.track} />
                </div>
              )}
              </div>
              <span className="shrink-0 text-[11px] font-bold text-[var(--mm-soft)]">
                {x.day === today ? 'today' : new Date(`${x.day}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Path */}
      <Card>
        <Label>The path</Label>
        <ol className="mt-3 flex flex-col">
          {goal.phases.map((p, i) => {
            const state = p.end_date < today ? 'done' : p.start_date <= today ? 'now' : 'next';
            return (
              <li key={p.id} className="flex gap-3 pb-4 last:pb-0">
                <div className="flex flex-col items-center">
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                      state === 'next' ? 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]' : 'bg-[var(--mm-primary)] text-white'
                    }`}
                  >
                    {state === 'done' ? '✓' : i + 1}
                  </span>
                  {i < goal.phases.length - 1 && <span className="mt-1 w-0.5 flex-1 bg-[var(--mm-line)]" />}
                </div>
                <div className={state === 'next' ? 'opacity-60' : ''}>
                  <div className="font-extrabold">
                    {p.title} {state === 'now' && <span className="mm-chip ml-1 align-middle">now</span>}
                  </div>
                  <div className="text-xs font-semibold text-[var(--mm-soft)]">
                    {fmtDate(p.start_date)} → {fmtDate(p.end_date)}
                  </div>
                  {p.why && state !== 'next' && <div className="mt-1 text-sm text-[var(--mm-soft)]">{p.why}</div>}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => setReplan(true)}
        className="mm-glass flex items-center justify-center gap-2 rounded-full py-4 font-bold"
      >
        <HugeiconsIcon icon={RefreshIcon} size={18} /> Something changed
      </motion.button>

      {/* Settings */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <div className="font-extrabold">Include in sharing</div>
            <div className="text-xs font-semibold text-[var(--mm-soft)]">{t.partner} sees it only while you two are sharing</div>
          </div>
          <SquishSwitch checked={goal.shared} onChange={(v) => void g.setShared(goal.id, v)} trackColor="var(--mm-line)" trackOnColor="var(--mm-primary)" thumbColor="#fff" thumbOnColor="#fff" ariaLabel="Share goal" width={50} height={30} />
        </div>
        <div className="mt-4 flex gap-2">
          <button onClick={() => void g.setStatus(goal.id, goal.status === 'paused' ? 'active' : 'paused')} className="mm-chip">
            {goal.status === 'paused' ? '▶︎ Resume' : '⏸ Pause'}
          </button>
          <button onClick={() => void g.setStatus(goal.id, 'done')} className="mm-chip">
            🎉 Mark achieved
          </button>
          <button
            onClick={() => {
              void g.setStatus(goal.id, 'archived');
              onBack();
            }}
            className="mm-chip"
          >
            Archive
          </button>
        </div>
      </Card>

      {goal.changes.length > 0 && (
        <Card>
          <Label>How the plan changed</Label>
          <ul className="mt-3 flex flex-col gap-3">
            {goal.changes.map((c) => (
              <li key={c.id} className="text-sm">
                <div className="font-bold">
                  v{c.from_version} → v{c.to_version} · <span className="font-semibold text-[var(--mm-soft)]">{fmtDate(c.created_at.slice(0, 10))}</span>
                </div>
                <div className="text-[var(--mm-soft)]">“{c.reason}”</div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <AnimatePresence>{replan && <ReplanFlow mode={mode} goal={goal} onClose={() => setReplan(false)} />}</AnimatePresence>
    </div>
  );
}

/* ───────────────────────── something changed ───────────────────────── */

const REASONS = ['My deadline moved', 'My goal itself changed', 'Too busy lately', 'Going faster than planned', 'Something else'];

function ReplanFlow({ mode, goal, onClose }: { mode: Side; goal: GoalView; onClose: () => void }) {
  const g = useGoals();
  const buddy = THEMES[mode].companion;
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [draft, setDraft] = useState<ReplanDraft | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const change = [reason !== 'Something else' ? reason : null, text.trim()].filter(Boolean).join('. ');

  const ask = async () => {
    setBusy(`${buddy} is re-working the plan…`);
    setError(null);
    if (!g.live) {
      const weeks = Math.max(1, Math.ceil((Date.parse(newDeadline || goal.deadline || addDays(istDay(), 84)) - Date.parse(istDay())) / (7 * 86_400_000)));
      setDraft({ ...localPlan(goal.title, weeks), message: 'Here’s an updated path from today. Everything you finished still counts.', keep: [`${goal.doneCount} steps already done`], drop: [], add: [change], new_deadline: newDeadline });
      setBusy(null);
      return;
    }
    const r = await coach<{ draft: ReplanDraft }>('replan', { goalId: goal.id, change, newDeadline });
    setBusy(null);
    if (r.error) return setError(r.error);
    setDraft(r.draft);
  };

  const accept = async () => {
    if (!draft) return;
    setBusy('Saving the new plan…');
    const deadline = draft.new_deadline || goal.deadline || addDays(istDay(), 84);
    if (!g.live) {
      g.applyLocal({ goalId: goal.id, plan: draft, deadline, hours: goal.hours_per_week ?? 5, reason: change, message: draft.message });
      return onClose();
    }
    const r = await coach('commit', { mode: 'replan', goalId: goal.id, plan: draft, newDeadline: draft.new_deadline, reason: change, message: draft.message });
    setBusy(null);
    if (r.error) return setError(r.error);
    await g.refresh();
    onClose();
  };

  return (
    <Overlay onClose={onClose} title="Something changed">
      {busy ? (
        <Thinking mode={mode} text={busy} />
      ) : !draft ? (
        <div className="flex flex-1 flex-col gap-4">
          <div className="flex items-center gap-3">
            <Mascot mode={mode} mood="hug" size={70} float={false} />
            <div className="text-2xl font-extrabold leading-tight">That&apos;s okay. Plans change. What happened?</div>
          </div>
          {error && <div className="rounded-2xl bg-[var(--mm-primary-soft)] p-3 text-sm font-bold text-[var(--mm-primary-ink)]">{error}</div>}
          <div className="flex flex-col gap-2">
            {REASONS.map((r) => (
              <Chip key={r} on={reason === r} onClick={() => setReason(r)}>
                {r}
              </Chip>
            ))}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder={`Tell ${buddy} a bit more (e.g. I want product roles now, not data roles)`}
            className="resize-none rounded-2xl bg-[var(--mm-card)] p-4 outline-none border border-[var(--mm-line)] placeholder:text-[var(--mm-soft)]"
          />
          <label className="flex items-center gap-3 text-sm font-semibold text-[var(--mm-soft)]">
            New deadline?
            <input
              type="date"
              min={addDays(istDay(), 7)}
              value={newDeadline}
              onChange={(e) => setNewDeadline(e.target.value)}
              className="h-11 rounded-xl bg-[var(--mm-card)] px-3 text-[var(--mm-ink)] outline-none border border-[var(--mm-line)]"
            />
          </label>
          <div className="flex-1" />
          <button disabled={change.length < 3} onClick={() => void ask()} className="h-14 rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white disabled:opacity-40">
            Show me the new plan
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {error && <div className="rounded-2xl bg-[var(--mm-primary-soft)] p-3 text-sm font-bold text-[var(--mm-primary-ink)]">{error}</div>}
          <div className="rounded-2xl bg-[var(--mm-primary-soft)] p-4 text-[15px] font-semibold text-[var(--mm-primary-ink)]">{draft.message}</div>
          <Card>
            <DiffList icon="✓" title="Carries over" items={draft.keep} />
            <DiffList icon="✕" title="No longer needed" items={draft.drop} />
            <DiffList icon="＋" title="New" items={draft.add} />
            {draft.new_deadline && (
              <div className="mt-3 text-sm font-bold">
                New deadline: <span className="text-[var(--mm-primary-ink)]">{fmtDate(draft.new_deadline)}</span>
              </div>
            )}
          </Card>
          <PlanPreview plan={draft} startDay={istDay()} />
          <div className="flex gap-2">
            <button onClick={onClose} className="h-14 flex-1 rounded-full bg-[var(--mm-primary-soft)] font-bold text-[var(--mm-primary-ink)]">
              Keep old plan
            </button>
            <button onClick={() => void accept()} className="h-14 flex-[1.5] rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white">
              Use new plan
            </button>
          </div>
        </div>
      )}
    </Overlay>
  );
}

function DiffList({ icon, title, items }: { icon: string; title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mb-3 last:mb-0">
      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">{title}</div>
      <ul className="mt-1 flex flex-col gap-1">
        {items.map((x, i) => (
          <li key={i} className="flex gap-2 text-sm">
            <span className="font-bold text-[var(--mm-primary-ink)]">{icon}</span>
            {x}
          </li>
        ))}
      </ul>
    </div>
  );
}

export { Target02Icon as GoalsIcon };
