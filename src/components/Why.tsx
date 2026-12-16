'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Mascot from './Mascot';
import { SafetyNote } from './Companion';
import { THEMES, type Mode } from '@/lib/theme';
import { needsSafety } from '@/lib/companion';
import { istDay } from '@/lib/supabase';
import { makeWallpaper, post, type Why, type WhyAnswer, type WhyDraft, type useWhys } from '@/lib/why';
import type { GoalView } from '@/lib/goals';

type Side = Exclude<Mode, 'neutral'>;
type Whys = ReturnType<typeof useWhys>;

/* ───────────────────────── the conversation ───────────────────────── */

type Stage = 'why' | 'ladder' | 'who' | 'scale' | 'lower' | 'vision' | 'obstacle' | 'writing' | 'review';
const ORDER: Stage[] = ['why', 'ladder', 'who', 'scale', 'lower', 'vision', 'obstacle', 'review'];

const WHO_CHIPS = ['Just me', 'Maa / Papa', 'My family', 'Future me', 'Someone special', 'My younger self'];
const OBSTACLE_CHIPS = ['Tired after work', 'Phone / scrolling', 'Overthinking', 'Low-mood days', 'No fixed time', 'Weekends'];

export function WhyFlow({ mode, goal, whys, onClose }: { mode: Side; goal: GoalView; whys: Whys; onClose: () => void }) {
  const t = THEMES[mode];
  const [stage, setStage] = useState<Stage>('why');
  const [answers, setAnswers] = useState<WhyAnswer[]>([]);
  const [question, setQuestion] = useState(`Why does “${goal.title}” matter to you?`);
  const [reflect, setReflect] = useState('');
  const [text, setText] = useState('');
  const [ladders, setLadders] = useState(0);
  const [importance, setImportance] = useState(7);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [draft, setDraft] = useState<WhyDraft | null>(null);
  const unsafe = needsSafety(text);

  const ask = (s: Stage, q: string, r = '') => {
    setStage(s);
    setQuestion(q);
    setReflect(r);
    setText('');
  };

  const write = async (all: WhyAnswer[]) => {
    setStage('writing');
    setErr(null);
    if (!whys.live) {
      await new Promise((r) => setTimeout(r, 1400));
      setDraft({
        poster_line: all[0]?.a.split(/[.!?]/)[0].slice(0, 70) || 'For the life I want to build.',
        why: all.slice(0, 2).map((x) => x.a).join(' ').slice(0, 300),
        for_whom: all.find((x) => x.q.startsWith('Who'))?.a ?? '',
        value: 'growth',
        identity: 'I’m someone who keeps showing up.',
        vision: all.find((x) => x.q.startsWith('Picture'))?.a ?? '',
        plans: [{ if: 'I feel too tired', then: 'I do just 10 minutes of the next step' }],
      });
      setStage('review');
      return;
    }
    const r = await post<WhyDraft>('/api/why/summary', { goalId: goal.id, answers: all, importance });
    if (r.error) {
      setErr(r.error);
      setStage('obstacle');
      return;
    }
    setDraft(r);
    setStage('review');
  };

  const next = async (answerText?: string) => {
    const a = (answerText ?? text).trim();
    if (!a || busy || needsSafety(a)) return;
    const all = [...answers, { q: question, a: a.slice(0, 1000) }];
    setAnswers(all);
    setErr(null);

    if (stage === 'why' || stage === 'ladder') {
      if (ladders >= 2) return ask('who', 'Who else are you doing this for — and what would it mean to them?');
      setBusy(true);
      const r = whys.live
        ? await post<{ reflect: string; question: string; reached: boolean }>('/api/why/followup', { goalId: goal.id, answers: all })
        : { reflect: 'That sounds really important to you.', question: ladders ? '' : 'And why does that matter so much to you?', reached: ladders > 0 };
      setBusy(false);
      setLadders((n) => n + 1);
      if (!r.error && !r.reached && r.question) return ask('ladder', r.question, r.reflect);
      return ask('who', 'Who else are you doing this for — and what would it mean to them?', r.reflect || '');
    }
    if (stage === 'who') return ask('scale', 'Right now, how much does this goal matter to you?');
    if (stage === 'lower') return ask('vision', 'Picture the day you’ve done it. Where are you, who do you tell, how does it feel?');
    if (stage === 'vision') return ask('obstacle', 'Honestly — what’s most likely to get in the way?');
    if (stage === 'obstacle') return write(all);
  };

  const progress = Math.max(0, ORDER.indexOf(stage === 'writing' ? 'review' : stage)) / (ORDER.length - 1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      className="mm-root fixed inset-0 z-50 overflow-y-auto bg-[var(--mm-bg)]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col px-5 pb-10 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold text-[var(--mm-soft)]">✨ Find your why</div>
          <button onClick={onClose} className="mm-glass rounded-full px-4 py-2 text-sm font-bold">
            Close
          </button>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--mm-primary-soft)]">
          <motion.div className="h-full rounded-full bg-[var(--mm-primary)]" animate={{ width: `${Math.max(6, progress * 100)}%` }} />
        </div>

        {stage === 'writing' ? (
          <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <Mascot mode={mode} mood="thinking" size={150} />
            <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.6 }} className="mt-4 text-lg font-extrabold">
              {t.companion} is putting your why into words…
            </motion.div>
          </div>
        ) : stage === 'review' && draft ? (
          <Review mode={mode} goal={goal} draft={draft} setDraft={setDraft} whys={whys} answers={answers} importance={importance} onDone={onClose} />
        ) : (
          <>
            <div className="mt-6 flex items-start gap-3">
              <div className="shrink-0">
                <Mascot mode={mode} mood={stage === 'vision' ? 'cheer' : 'thinking'} size={64} />
              </div>
              <div className="flex flex-col gap-2">
                {reflect && (
                  <motion.div key={`r-${reflect}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl rounded-tl-md bg-[var(--mm-primary-soft)] px-4 py-2.5 text-sm italic">
                    {reflect}
                  </motion.div>
                )}
                <motion.div key={question} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reflect ? 0.25 : 0 }} className="rounded-2xl rounded-tl-md bg-[var(--mm-card)] px-4 py-3 text-lg font-extrabold leading-snug shadow-[var(--mm-shadow)]">
                  {question}
                </motion.div>
              </div>
            </div>

            {stage === 'scale' ? (
              <div className="mt-8">
                <div className="text-center text-6xl font-extrabold tabular-nums">{importance}</div>
                <input type="range" min={0} max={10} value={importance} onChange={(e) => setImportance(Number(e.target.value))} className="mt-4 w-full accent-[var(--mm-primary)]" />
                <div className="flex justify-between text-xs font-semibold text-[var(--mm-soft)]">
                  <span>not at all</span>
                  <span>more than anything</span>
                </div>
                <button
                  onClick={() => {
                    setAnswers((x) => [...x, { q: 'Out of 10, how much does it matter?', a: String(importance) }]);
                    ask('lower', importance <= 1 ? 'What would need to change for it to matter more?' : `Why ${importance} — and not ${Math.max(0, importance - 3)}?`);
                  }}
                  className="mt-6 w-full rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white"
                >
                  That’s my number
                </button>
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-3">
                {(stage === 'who' || stage === 'obstacle') && (
                  <div className="flex flex-wrap gap-1.5">
                    {(stage === 'who' ? WHO_CHIPS : OBSTACLE_CHIPS).map((c) => (
                      <button key={c} onClick={() => setText((x) => (x ? `${x}, ${c.toLowerCase()}` : c))} className="mm-glass rounded-full px-3 py-1.5 text-xs font-bold">
                        {c}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  autoFocus
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={4}
                  maxLength={1000}
                  placeholder={stage === 'obstacle' ? 'e.g. I come home tired and end up scrolling…' : 'Say it the way you’d say it to a friend…'}
                  className="resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-4 py-3 text-[15px] outline-none placeholder:text-[var(--mm-soft)]"
                />
                {unsafe && <SafetyNote />}
                {err && <p className="text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
                <button onClick={() => void next()} disabled={!text.trim() || busy || unsafe} className="rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white disabled:opacity-40">
                  {busy ? `${t.companion} is listening…` : stage === 'obstacle' ? 'Write my why ✨' : 'Next'}
                </button>
                {stage === 'who' && (
                  <button onClick={() => void next('Just me — this one is for myself.')} className="text-xs font-bold text-[var(--mm-soft)]">
                    It’s just for me
                  </button>
                )}
                <p className="text-center text-[11px] text-[var(--mm-soft)]">Private to you. Used only to write your why and your reminders.</p>
              </div>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}

function Field({ label, value, onChange, rows = 2 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--mm-soft)]">{label}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} className="resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-[15px] outline-none" />
    </label>
  );
}

function Review({
  mode,
  goal,
  draft,
  setDraft,
  whys,
  answers,
  importance,
  onDone,
}: {
  mode: Side;
  goal: GoalView;
  draft: WhyDraft;
  setDraft: (d: WhyDraft) => void;
  whys: Whys;
  answers: WhyAnswer[];
  importance: number;
  onDone: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof WhyDraft, v: string) => setDraft({ ...draft, [k]: v });
  const setPlan = (i: number, k: 'if' | 'then', v: string) => setDraft({ ...draft, plans: draft.plans.map((p, j) => (j === i ? { ...p, [k]: v } : p)) });

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="text-center">
        <Mascot mode={mode} mood="cheer" size={110} />
        <div className="mt-2 text-xl font-extrabold">Here’s your why</div>
        <p className="text-sm text-[var(--mm-soft)]">Change anything until it feels true.</p>
      </div>
      <Field label="Poster line" value={draft.poster_line ?? ''} onChange={(v) => set('poster_line', v)} />
      <Field label="My why" value={draft.why} onChange={(v) => set('why', v)} rows={3} />
      <Field label="Also for" value={draft.for_whom ?? ''} onChange={(v) => set('for_whom', v)} rows={1} />
      <Field label="Who I’m becoming" value={draft.identity ?? ''} onChange={(v) => set('identity', v)} rows={1} />
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--mm-soft)]">My if-then plans</span>
        {draft.plans.map((p, i) => (
          <div key={i} className="mm-glass flex flex-col gap-1 rounded-2xl p-3 text-sm">
            <div className="flex items-start gap-2">
              <b className="pt-1">If</b>
              <input value={p.if} onChange={(e) => setPlan(i, 'if', e.target.value)} className="flex-1 rounded-xl bg-transparent px-1 py-1 outline-none" />
            </div>
            <div className="flex items-start gap-2">
              <b className="pt-1">then</b>
              <input value={p.then} onChange={(e) => setPlan(i, 'then', e.target.value)} className="flex-1 rounded-xl bg-transparent px-1 py-1 outline-none" />
            </div>
          </div>
        ))}
      </div>
      {err && <p className="text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
      <button
        onClick={async () => {
          if (!draft.why.trim()) return;
          setSaving(true);
          const e = await whys.save(goal.id, { ...draft, plans: draft.plans.filter((p) => p.if.trim() && p.then.trim()), answers, importance });
          setSaving(false);
          if (e) setErr(e);
          else onDone();
        }}
        disabled={saving || !draft.why.trim()}
        className="rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'This is my why 💛'}
      </button>
    </div>
  );
}

/* ───────────────────────── the poster (top of Goals) ───────────────────────── */

export function WhyPoster({ mode, items, onOpenGoal, whys }: { mode: Side; items: { goal: GoalView; why: Why }[]; onOpenGoal: (id: string) => void; whys: Whys }) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [check, setCheck] = useState<number | null>(null);
  if (!items.length) return null;
  const { goal, why } = items[Math.min(idx, items.length - 1)];
  const her = mode === 'her';
  const needsCheck = why.importance !== null && (!why.checked_at || Date.parse(istDay()) - Date.parse(why.checked_at) >= 7 * 86_400_000);
  const dropped = check !== null && why.importance !== null && check <= why.importance - 3;

  return (
    <div className="flex flex-col gap-2">
      <motion.div
        key={`${goal.id}-${flipped}`}
        initial={{ rotateY: 90, opacity: 0 }}
        animate={{ rotateY: 0, opacity: 1 }}
        transition={{ duration: 0.35 }}
        onClick={() => setFlipped((f) => !f)}
        className="relative cursor-pointer overflow-hidden rounded-[28px] p-6 shadow-[var(--mm-shadow)]"
        style={{
          background: her ? 'linear-gradient(150deg,#FFE4EF 0%,#FFC2DA 55%,#F472B6 100%)' : 'linear-gradient(150deg,#0B1224 0%,#13224A 60%,#1E3A8A 100%)',
          color: her ? '#5B1238' : '#F1F5FF',
          minHeight: 260,
        }}
      >
        {!flipped ? (
          <>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] opacity-70">My why · {goal.title}</div>
            <div className="mt-3 pr-16 text-[28px] font-extrabold leading-[1.15]">“{why.poster_line || why.why}”</div>
            {why.for_whom && <div className="mt-3 pr-24 text-sm font-bold opacity-80">For {why.for_whom.replace(/^for\s+/i, '')}</div>}
            {why.identity && <div className="mt-1 pr-24 text-sm italic opacity-75">{why.identity}</div>}
            <div className="mt-5 flex items-center gap-3 pr-24 text-xs font-bold opacity-80">
              <span>{goal.progress}% of the plan</span>
              <span>·</span>
              <span>{goal.doneCount} steps done</span>
            </div>
            <div className="absolute bottom-3 right-3 w-[96px] opacity-95">
              <Mascot mode={mode} mood="cheer" size={96} />
            </div>
            <div className="mt-2 text-[10px] font-bold opacity-60">tap to see your plans</div>
          </>
        ) : (
          <>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] opacity-70">When it gets hard</div>
            <div className="mt-3 flex flex-col gap-3">
              {why.plans.length === 0 && <div className="text-sm opacity-80">No plans yet — redo your why to add some.</div>}
              {why.plans.map((p, i) => (
                <div key={i} className="rounded-2xl px-4 py-3 text-[15px] font-semibold" style={{ background: her ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.08)' }}>
                  If {p.if.replace(/^if\s+/i, '')} → <b>{p.then.replace(/^then\s+/i, '')}</b>
                </div>
              ))}
            </div>
            {why.vision && <div className="mt-4 text-sm italic opacity-80">The day it’s done: {why.vision}</div>}
          </>
        )}
      </motion.div>

      <div className="flex items-center justify-between px-1">
        <div className="flex gap-1.5">
          {items.length > 1 &&
            items.map((x, i) => (
              <button
                key={x.goal.id}
                aria-label={x.goal.title}
                onClick={() => {
                  setIdx(i);
                  setFlipped(false);
                }}
                className="h-2.5 rounded-full transition-all"
                style={{ width: i === idx ? 22 : 10, background: i === idx ? 'var(--mm-primary)' : 'var(--mm-line)' }}
              />
            ))}
        </div>
        <div className="flex gap-3 text-xs font-bold text-[var(--mm-primary-ink)]">
          <button onClick={() => onOpenGoal(goal.id)}>Open goal</button>
          <button
            onClick={async () => {
              setMsg('Making your wallpaper…');
              const e = await makeWallpaper({ side: mode, line: why.poster_line || why.why, forWhom: why.for_whom, identity: why.identity, goal: goal.title });
              setMsg(e ?? 'Saved? Set it in Photos → Share → Use as Wallpaper');
              setTimeout(() => setMsg(null), 5000);
            }}
          >
            📱 Wallpaper
          </button>
        </div>
      </div>
      {msg && <p className="px-1 text-[11px] font-semibold text-[var(--mm-soft)]">{msg}</p>}

      {needsCheck && (
        <div className="mm-card p-4">
          <div className="text-sm font-extrabold">Weekly check-in: is this still a {why.importance}/10 for you?</div>
          <input type="range" min={0} max={10} value={check ?? why.importance ?? 7} onChange={(e) => setCheck(Number(e.target.value))} className="mt-3 w-full accent-[var(--mm-primary)]" />
          <div className="mt-1 flex items-center justify-between">
            <span className="text-2xl font-extrabold tabular-nums">{check ?? why.importance}</span>
            <button
              onClick={() => void whys.update(goal.id, { importance: check ?? why.importance, checked_at: istDay() })}
              className="rounded-full bg-[var(--mm-primary)] px-4 py-2 text-xs font-bold text-white"
            >
              {check === null || check === why.importance ? 'Still true' : 'Update'}
            </button>
          </div>
          {dropped && <p className="mt-2 text-xs font-semibold text-[var(--mm-primary-ink)]">That’s a big drop — and that’s okay. Open the goal and redo your why; goals are allowed to change.</p>}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── on the goal page ───────────────────────── */

export function WhySection({ mode, goal, whys }: { mode: Side; goal: GoalView; whys: Whys }) {
  const [flow, setFlow] = useState(false);
  const why = whys.byGoal(goal.id);
  return (
    <>
      {why ? (
        <div className="mm-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">My why</span>
            <button onClick={() => setFlow(true)} className="text-xs font-bold text-[var(--mm-primary-ink)]">
              Redo
            </button>
          </div>
          <div className="mt-2 text-lg font-extrabold leading-snug">“{why.poster_line || why.why}”</div>
          {why.poster_line && <p className="mt-1 text-sm text-[var(--mm-soft)]">{why.why}</p>}
          {why.plans.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              {why.plans.map((p, i) => (
                <li key={i}>
                  If {p.if.replace(/^if\s+/i, '')} → <b>{p.then.replace(/^then\s+/i, '')}</b>
                </li>
              ))}
            </ul>
          )}
          <label className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--mm-line)] pt-3 text-xs font-semibold text-[var(--mm-soft)]">
            Show my why to {THEMES[mode].partner}
            <input type="checkbox" checked={why.shared} onChange={(e) => void whys.update(goal.id, { shared: e.target.checked })} className="h-5 w-5 accent-[var(--mm-primary)]" />
          </label>
        </div>
      ) : (
        <button onClick={() => setFlow(true)} className="flex items-center gap-3 rounded-[24px] border-2 border-dashed border-[var(--mm-primary)] p-4 text-left">
          <span className="text-2xl">✨</span>
          <span className="flex-1">
            <span className="block font-extrabold">Find your why</span>
            <span className="block text-xs text-[var(--mm-soft)]">5 minutes with {THEMES[mode].companion}. It powers your poster and reminders.</span>
          </span>
          <span className="font-bold text-[var(--mm-primary-ink)]">→</span>
        </button>
      )}
      <AnimatePresence>{flow && <WhyFlow mode={mode} goal={goal} whys={whys} onClose={() => setFlow(false)} />}</AnimatePresence>
    </>
  );
}
