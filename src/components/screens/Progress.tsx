'use client';

import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { Card, Label } from '../ui';
import { useCouple } from '@/lib/store';
import { useGoals } from '@/lib/goals';
import { useProgress, fmtMin, mondayOf, addDays, type Progress as P } from '@/lib/progress';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';

type Side = Exclude<Mode, 'neutral'>;

export default function Progress({ mode, userId, onBack }: { mode: Side; userId: string | null; onBack: () => void }) {
  const t = THEMES[mode];
  const p = useProgress(userId, mode);
  const [info, setInfo] = useState<'habit' | 'consistency' | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 pt-2">
        <button onClick={onBack} aria-label="Back" className="mm-glass grid h-10 w-10 place-items-center rounded-full">
          <HugeiconsIcon icon={ArrowLeft01Icon} size={22} />
        </button>
        <div className="text-[34px] font-extrabold leading-none tracking-tight">Progress</div>
      </div>

      {!p ? (
        <Card>
          <div className="h-24 animate-pulse rounded-2xl bg-[var(--mm-primary-soft)]" />
        </Card>
      ) : (
        <>
          <Glance p={p} />
          <FocusCard p={p} />
          <HabitCard p={p} onInfo={() => setInfo('habit')} />
          <ConsistencyCard p={p} onInfo={() => setInfo('consistency')} />
          <GoalsCard p={p} />
          <TogetherCard mode={mode} />
          <p className="px-2 pb-2 text-center text-xs text-[var(--mm-soft)]">Small days count. {t.companion} is proud of every one of them.</p>
        </>
      )}

      <AnimatePresence>{info && <InfoSheet kind={info} mode={mode} onClose={() => setInfo(null)} />}</AnimatePresence>
    </div>
  );
}

/* ───────────────────────── this week at a glance ───────────────────────── */

function Delta({ now, before, fmt = (n: number) => String(n) }: { now: number; before: number; fmt?: (n: number) => string }) {
  const d = now - before;
  if (d === 0) return <span className="text-[11px] font-bold text-[var(--mm-soft)]">same as last week</span>;
  return (
    <span className={`text-[11px] font-bold ${d > 0 ? 'text-emerald-500' : 'text-[var(--mm-soft)]'}`}>
      {d > 0 ? '↑' : '↓'} {fmt(Math.abs(d))}
    </span>
  );
}

function Glance({ p }: { p: P }) {
  const tiles = [
    { label: 'Focus sessions', value: String(p.week.sessions), delta: <Delta now={p.week.sessions} before={p.lastWeekSoFar.sessions} /> },
    { label: 'Focus time', value: fmtMin(p.week.minutes), delta: <Delta now={p.week.minutes} before={p.lastWeekSoFar.minutes} fmt={fmtMin} /> },
    { label: 'Days you showed up', value: `${p.week.days}`, delta: <Delta now={p.week.days} before={p.lastWeekSoFar.days} /> },
  ];
  return (
    <div>
      <div className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">This week · vs this time last week</div>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map((x, k) => (
          <motion.div key={x.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.05 }} className="mm-card flex flex-col gap-1 p-3">
            <div className="text-[26px] font-extrabold leading-none tabular-nums">{x.value}</div>
            <div className="text-[11px] font-semibold leading-tight text-[var(--mm-soft)]">{x.label}</div>
            {x.delta}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── focus ───────────────────────── */

function FocusCard({ p }: { p: P }) {
  const max = Math.max(25, ...p.focusByDay.map((d) => Math.max(d.mine, d.last)));
  const total = p.finished + p.stoppedEarly;
  return (
    <Card>
      <Label>Focus</Label>
      <p className="mt-2 rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-[13px] font-semibold leading-snug">
        🎯 Focus time = time you gave your goal instead of your phone. Studying, practising, building — it all counts.
      </p>

      <div className="mt-4 flex h-36 items-end justify-between gap-2">
        {p.focusByDay.map((d, k) => (
          <div key={k} className="flex flex-1 flex-col items-center gap-1">
            <div className="text-[10px] font-bold tabular-nums text-[var(--mm-soft)]">{d.mine ? d.mine : ''}</div>
            <div className="relative flex h-28 w-full items-end justify-center">
              <div className="absolute bottom-0 w-6 rounded-t-lg bg-[var(--mm-line)]" style={{ height: `${(d.last / max) * 100}%`, opacity: 0.7 }} />
              <motion.div
                className="relative w-4 rounded-t-lg bg-[var(--mm-primary)]"
                initial={{ height: 0 }}
                animate={{ height: `${(d.mine / max) * 100}%` }}
                transition={{ delay: k * 0.04, type: 'spring', stiffness: 140, damping: 18 }}
                style={{ minHeight: d.future ? 0 : 3, opacity: d.future ? 0.2 : 1 }}
              />
            </div>
            <span className={`text-[11px] font-bold ${d.isToday ? 'text-[var(--mm-primary-ink)]' : 'text-[var(--mm-soft)]'}`}>{d.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 text-[11px] font-bold text-[var(--mm-soft)]">
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--mm-primary)]" />This week (min)</span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--mm-line)]" />Last week</span>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        <Stat value={total ? `${Math.round((p.finished / total) * 100)}%` : '–'} label="finished, not stopped early" />
        <Stat value={p.bestTime ? p.bestTime.emoji : '–'} label={p.bestTime ? `best: ${p.bestTime.label.toLowerCase()}` : 'best time: soon'} />
        <Stat value={String(p.together)} label="focused together" />
      </div>

      <div className="mt-5">
        <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">8 weeks</div>
        <Trend points={p.trend} />
      </div>
    </Card>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-[var(--mm-primary-soft)] px-2 py-3">
      <div className="text-xl font-extrabold tabular-nums">{value}</div>
      <div className="mt-0.5 text-[10px] font-semibold leading-tight text-[var(--mm-soft)]">{label}</div>
    </div>
  );
}

function Trend({ points }: { points: { label: string; minutes: number }[] }) {
  const W = 300;
  const H = 104;
  const max = Math.max(60, ...points.map((x) => x.minutes));
  const xy = points.map((x, i) => [18 + (i * (W - 36)) / (points.length - 1), H - 18 - (x.minutes / max) * (H - 42)] as const);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${xy[xy.length - 1][0]} ${H - 18} L${xy[0][0]} ${H - 18} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" aria-label="Focus minutes per week, last 8 weeks">
      <path d={area} fill="var(--mm-primary)" opacity="0.12" />
      <motion.path d={line} fill="none" stroke="var(--mm-primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
      {xy.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={i === xy.length - 1 ? 4.5 : 3} fill="var(--mm-primary)" />
          {(i === xy.length - 1 || points[i].minutes === max) && points[i].minutes > 0 && (
            <text x={x} y={y - 8} textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
              {fmtMin(points[i].minutes)}
            </text>
          )}
          <text x={x} y={H - 4} textAnchor="middle" fontSize="9" fill="var(--mm-soft)">
            {points[i].label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ───────────────────────── habit strength ───────────────────────── */

function InfoButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1 text-xs font-bold text-[var(--mm-primary-ink)]">
      <HugeiconsIcon icon={InformationCircleIcon} size={16} /> {children}
    </button>
  );
}

function HabitCard({ p, onInfo }: { p: P; onInfo: () => void }) {
  const W = 300;
  const H = 120;
  const DAYS = 100;
  const k = Math.log(20) / 66;
  const fx = (d: number) => 12 + (d / DAYS) * (W - 24);
  const fy = (s: number) => H - 20 - s * (H - 36);
  const curve = Array.from({ length: 51 }, (_, i) => {
    const d = (i / 50) * DAYS;
    return `${i ? 'L' : 'M'}${fx(d).toFixed(1)} ${fy(1 - Math.exp(-k * d)).toFixed(1)}`;
  }).join(' ');
  const me = Math.min(DAYS, p.showedUp);
  const pct = Math.round(p.strength * 100);

  return (
    <Card>
      <div className="flex items-center justify-between">
        <Label>Habit strength</Label>
        <InfoButton onClick={onInfo}>What’s the 66 days?</InfoButton>
      </div>
      <div className="mt-2 flex items-end gap-2">
        <div className="text-3xl font-extrabold tabular-nums">{p.showedUp}</div>
        <div className="pb-1 text-sm font-semibold text-[var(--mm-soft)]">days of showing up · about {pct}% automatic</div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" aria-label="Habit strength curve">
        <line x1={fx(66)} x2={fx(66)} y1={10} y2={H - 20} stroke="var(--mm-line)" strokeDasharray="3 4" />
        <text x={fx(66)} y={H - 6} textAnchor="middle" fontSize="9" fill="var(--mm-soft)">66</text>
        <text x={fx(0)} y={H - 6} fontSize="9" fill="var(--mm-soft)">day 1</text>
        <path d={curve} fill="none" stroke="var(--mm-line)" strokeWidth="3" strokeLinecap="round" />
        <motion.path
          d={curve}
          fill="none"
          stroke="var(--mm-primary)"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: Math.max(0.01, me / DAYS) }}
          transition={{ duration: 1.1 }}
        />
        <motion.circle cx={fx(me)} cy={fy(p.strength)} r="6" fill="var(--mm-primary)" stroke="white" strokeWidth="2.5" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1 }} />
        <text x={Math.min(fx(me) + 10, W - 70)} y={fy(p.strength) + (p.strength > 0.7 ? 16 : -10)} fontSize="10" fontWeight="700" fill="currentColor">
          you are here
        </text>
      </svg>
      <p className="mt-1 text-xs text-[var(--mm-soft)]">
        {p.showedUp < 14
          ? 'The steep part — every day now adds the most.'
          : p.showedUp < 66
            ? 'Climbing. It’s starting to feel less like effort.'
            : 'Mostly automatic now. Keep it easy to keep.'}
      </p>
    </Card>
  );
}

/* ───────────────────────── consistency ───────────────────────── */

function ConsistencyCard({ p, onInfo }: { p: P; onInfo: () => void }) {
  const shades = ['var(--mm-primary-soft)', 'color-mix(in srgb, var(--mm-primary) 40%, transparent)', 'color-mix(in srgb, var(--mm-primary) 70%, transparent)', 'var(--mm-primary)'];
  const line = p.activeToday
    ? 'Today counts ✓'
    : p.missedYesterday
      ? 'Missed yesterday — today is the one that matters. Never miss twice.'
      : 'Today isn’t done yet. One tiny step counts.';
  return (
    <Card>
      <div className="flex items-center justify-between">
        <Label>Consistency</Label>
        <InfoButton onClick={onInfo}>Why it matters</InfoButton>
      </div>
      <div className="mt-2 flex items-end gap-2">
        <div className="text-3xl font-extrabold tabular-nums">{p.consistency.pct}%</div>
        <div className="pb-1 text-sm font-semibold text-[var(--mm-soft)]">
          showed up {p.consistency.days} of {p.consistency.of} days
        </div>
      </div>

      <div className="mt-4 flex gap-[3px]">
        <div className="mr-1 flex flex-col gap-[3px] text-[9px] font-bold leading-[14px] text-[var(--mm-soft)]">
          {['M', '', 'W', '', 'F', '', 'S'].map((l, i) => (
            <span key={i} className="h-[14px]">{l}</span>
          ))}
        </div>
        {p.heat.map((week, w) => (
          <div key={w} className="flex flex-1 flex-col gap-[3px]">
            {week.map((d) => (
              <motion.div
                key={d.day}
                title={d.day}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: d.future ? 0.25 : 1, scale: 1 }}
                transition={{ delay: w * 0.02 }}
                className="aspect-square w-full rounded-[4px]"
                style={{ background: d.future ? 'transparent' : shades[d.level], outline: d.day === p.today ? '2px solid var(--mm-ink)' : 'none', outlineOffset: -1 }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] font-semibold text-[var(--mm-soft)]">
        less {shades.map((s, i) => <i key={i} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s }} />)} more
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Stat value={String(p.comebacks)} label="comebacks — back the day after a miss" />
        <Stat value={String(p.week.days)} label="days this week" />
      </div>
      <p className="mt-3 text-sm font-semibold">{line}</p>
    </Card>
  );
}

/* ───────────────────────── goals ───────────────────────── */

function GoalsCard({ p }: { p: P }) {
  const goals = useGoals();
  const active = goals.mine.filter((g) => g.status === 'active');
  if (active.length === 0) return null;
  const mon = mondayOf(p.today);
  const sun = addDays(mon, 6);
  return (
    <Card>
      <Label>Goals</Label>
      <div className="mt-3 flex flex-col gap-4">
        {active.map((g) => {
          const week = g.tasks.filter((x) => x.day >= mon && x.day <= sun && x.status !== 'dropped');
          const done = week.filter((x) => x.status === 'done').length;
          return (
            <div key={g.id}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="truncate text-sm font-bold">{g.title}</div>
                <div className="shrink-0 text-sm font-extrabold tabular-nums">{g.progress}%</div>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--mm-primary-soft)]">
                <motion.div className="h-full rounded-full bg-[var(--mm-primary)]" initial={{ width: 0 }} animate={{ width: `${g.progress}%` }} transition={{ duration: 0.8 }} />
              </div>
              <div className="mt-1 text-[11px] font-semibold text-[var(--mm-soft)]">
                This week: {done} of {week.length} steps{g.currentPhase ? ` · ${g.currentPhase.title}` : ''}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ───────────────────────── together ───────────────────────── */

function TogetherCard({ mode }: { mode: Side }) {
  const data = useCouple();
  const t = THEMES[mode];
  if (!data.canSee) return null;
  const mine = data.week.mine.reduce((a, b) => a + b, 0);
  const theirs = data.week.theirs.reduce((a, b) => a + b, 0);
  const max = Math.max(1, mine, theirs);
  return (
    <Card>
      <Label>Both of us · last 7 days</Label>
      {[
        { name: 'You', m: mine, c: 'var(--mm-primary)' },
        { name: t.partner, m: theirs, c: partnerColor[mode] },
      ].map((r) => (
        <div key={r.name} className="mt-3">
          <div className="flex justify-between text-sm font-bold">
            <span>{r.name}</span>
            <span className="tabular-nums">{fmtMin(r.m)}</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-[var(--mm-primary-soft)]">
            <motion.div className="h-full rounded-full" style={{ background: r.c }} initial={{ width: 0 }} animate={{ width: `${(r.m / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <p className="mt-3 text-xs text-[var(--mm-soft)]">Not a race — a reason to cheer each other on 📞</p>
    </Card>
  );
}

/* ───────────────────────── explainers ───────────────────────── */

function InfoSheet({ kind, mode, onClose }: { kind: 'habit' | 'consistency'; mode: Side; onClose: () => void }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-3" onClick={onClose}>
      <motion.div initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} className="mm-card max-h-[85vh] w-full max-w-md overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        {kind === 'habit' ? (
          <>
            <div className="text-xl font-extrabold">What’s the 66 days?</div>
            <div className="mt-3 flex flex-col gap-3 text-[15px] leading-relaxed">
              <p>
                In 2009, psychologist <b>Phillippa Lally</b> and her team at University College London asked 96 people to pick one new daily habit — like a walk
                after breakfast or a glass of water with lunch — and log it every day for 12 weeks.
              </p>
              <p>
                On average it took <b>66 days</b> before the habit felt automatic, something you do without having to push yourself. But it ranged from{' '}
                <b>18 to 254 days</b>, so 66 is a guide, not a deadline.
              </p>
              <p>
                The biggest jumps came <b>in the early days</b>. That’s why the curve is steep at the start — and why the first weeks matter most.
              </p>
              <p>
                This app counts <b>days you showed up</b>, not calendar days. A quiet day doesn’t move you back; it just doesn’t move you forward.
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="text-xl font-extrabold">Why consistency beats intensity</div>
            <div className="mt-3 flex flex-col gap-3 text-[15px] leading-relaxed">
              <p>
                Habits grow from <b>repeating something small</b>, again and again. Twenty minutes on five days builds the habit far more than one three-hour session.
              </p>
              <p>
                In the same study, <b>missing one day barely mattered</b>. What hurt was missing again and again. So the rule here isn’t “never miss” — it’s{' '}
                <b>never miss twice</b>.
              </p>
              <p>
                That’s why this page shows <b>comebacks</b> instead of a streak that resets to zero. Coming back after a miss is the skill that actually builds the habit.
              </p>
              <p>A day counts when you finish a task or goal step, focus for 10+ minutes, or check in.</p>
            </div>
          </>
        )}
        <button onClick={onClose} className="mt-6 w-full rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white">
          Got it {mode === 'her' ? '🌸' : '💙'}
        </button>
      </motion.div>
    </motion.div>
  );
}
