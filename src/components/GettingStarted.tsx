'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Card, Label } from './ui';
import { useCouple } from '@/lib/store';
import { useGoals } from '@/lib/goals';
import { useSolo } from '@/lib/solo';
import { THEMES, type Mode } from '@/lib/theme';
import type { Progress } from '@/lib/progress';
import type { Tab } from './BottomNav';

/** First-week checklist for new people. Hides itself when done (or dismissed). */
export function GettingStarted({
  mode,
  userId,
  progress,
  pushOn,
  onGo,
  onOpenAccount,
}: {
  mode: Exclude<Mode, 'neutral'>;
  userId: string;
  progress: Progress | null;
  pushOn: boolean;
  onGo: (t: Tab) => void;
  onOpenAccount: () => void;
}) {
  const data = useCouple();
  const goals = useGoals();
  const solo = useSolo();
  const key = `mm-getting-started-${userId}`;
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(key) === 'done';
    } catch {
      return false;
    }
  });

  const items = [
    { done: data.myTasks.length > 0 || (progress?.showedUp ?? 0) > 0, label: 'Add today’s first tiny step', hint: 'Right below — 3 max', go: () => document.getElementById('today-tasks')?.scrollIntoView({ behavior: 'smooth' }) },
    { done: goals.mine.length > 0, label: `Set a goal with ${THEMES[mode].companion}`, hint: 'It plans the weeks for you', go: () => onGo('goals') },
    { done: Boolean(progress?.trend.some((w) => w.minutes > 0)), label: 'Try a 15-minute focus', hint: 'Phone down, timer on', go: () => onGo('focus') },
    { done: pushOn, label: 'Turn on notifications', hint: 'Nudges, cheers and reminders', go: onOpenAccount },
    { done: !solo, label: 'Invite a companion', hint: 'Optional — solo works too', go: () => onGo('together') },
  ];
  const doneCount = items.filter((i) => i.done).length;
  const show = !hidden && doneCount < items.length;

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
          <Card>
            <div className="flex items-center justify-between">
              <Label>Getting started</Label>
              <span className="mm-chip">
                {doneCount} of {items.length}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--mm-primary-soft)]">
              <motion.div className="h-full rounded-full bg-[var(--mm-primary)]" animate={{ width: `${(doneCount / items.length) * 100}%` }} />
            </div>
            <ul className="mt-3 flex flex-col gap-1">
              {items.map((i) => (
                <li key={i.label}>
                  <button onClick={i.go} disabled={i.done} className="flex w-full items-center gap-3 rounded-2xl px-1 py-2 text-left disabled:opacity-100">
                    <span
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold"
                      style={{ background: i.done ? 'var(--mm-primary)' : 'var(--mm-primary-soft)', color: i.done ? '#fff' : 'var(--mm-soft)' }}
                    >
                      {i.done ? '✓' : ''}
                    </span>
                    <span className="flex-1">
                      <span className={`block text-sm font-bold ${i.done ? 'text-[var(--mm-soft)] line-through' : ''}`}>{i.label}</span>
                      {!i.done && <span className="block text-[11px] text-[var(--mm-soft)]">{i.hint}</span>}
                    </span>
                    {!i.done && <span className="text-sm font-bold text-[var(--mm-primary-ink)]">→</span>}
                  </button>
                </li>
              ))}
            </ul>
            <button
              onClick={() => {
                setHidden(true);
                try {
                  localStorage.setItem(key, 'done');
                } catch {}
              }}
              className="mt-1 w-full text-center text-xs font-bold text-[var(--mm-soft)]"
            >
              Hide this
            </button>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
