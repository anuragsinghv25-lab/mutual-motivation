'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { EyeIcon } from '@hugeicons/core-free-icons';
import { LettersCard, QuestionCard } from '../Companion';
import { LockedPartner, ViewingUntil } from '../Access';
import PulseHeart from '../bits/PulseHeart';
import { Card, Label, Avatar } from '../ui';
import { useCouple } from '@/lib/store';
import { useGoals } from '@/lib/goals';
import { GoalCard } from './Goals';
import { useWhys } from '@/lib/why';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';

export default function Together({
  mode,
  userId,
  companionSlot,
  solo = false,
}: {
  mode: Exclude<Mode, 'neutral'>;
  userId: string | null;
  /** live mode: your companion, or how to invite one */
  companionSlot?: React.ReactNode;
  solo?: boolean;
}) {
  const t = THEMES[mode];
  const data = useCouple();
  const goals = useGoals();
  const whys = useWhys(userId);
  const tracking = data.canSee;
  const week = data.week;
  const mine = week.mine;
  const theirs = week.theirs;
  const max = Math.max(1, ...mine, ...theirs);

  // Opening this tab counts as "seeing" the other person's day.
  const { markSeen } = data.actions;
  useEffect(() => {
    if (tracking) void markSeen();
  }, [tracking, markSeen]);

  return (
    <div className="flex flex-col gap-4">
      <div className="pt-2 text-[34px] font-extrabold leading-none tracking-tight">Together</div>

      {companionSlot}

      {/* Access */}
      {!solo && (
      <Card>
        {data.canSee ? (
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]">
              <HugeiconsIcon icon={EyeIcon} size={22} />
            </div>
            <div className="flex-1">
              <div className="font-extrabold">Sharing with {t.partner}</div>
              <div className="mt-1"><ViewingUntil /></div>
            </div>
          </div>
        ) : (
          <LockedPartner mode={mode} />
        )}
      </Card>
      )}

      <AnimatePresence initial={false}>
        {tracking && (
          <motion.div
            key="tracked"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-col gap-4 overflow-hidden"
          >
            {/* Week */}
            <Card>
              <div className="flex items-center justify-between">
                <Label>This week · focus</Label>
                <div className="flex gap-3 text-[11px] font-bold">
                  <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--mm-primary)]" />You</span>
                  <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full" style={{ background: partnerColor[mode] }} />{t.partner}</span>
                </div>
              </div>
              <div className="mt-4 flex h-32 items-end justify-between gap-2">
                {week.labels.map((d, k) => (
                  <div key={k} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex h-28 w-full items-end justify-center gap-[3px]">
                      <motion.div
                        className="w-2.5 rounded-full bg-[var(--mm-primary)]"
                        initial={{ height: 0 }}
                        animate={{ height: `${(mine[k] / max) * 100}%` }}
                        transition={{ delay: k * 0.05, type: 'spring' }}
                        style={{ minHeight: 4 }}
                      />
                      <motion.div
                        className="w-2.5 rounded-full"
                        initial={{ height: 0 }}
                        animate={{ height: `${(theirs[k] / max) * 100}%` }}
                        transition={{ delay: k * 0.05 + 0.03, type: 'spring' }}
                        style={{ background: partnerColor[mode], opacity: 0.8, minHeight: 4 }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[var(--mm-soft)]">{d}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-[var(--mm-soft)]">Not a race — something to talk about on your call 📞</p>
            </Card>

            {/* Partner's shared goals */}
            {goals.partner.length > 0 && (
              <Card>
                <Label>{t.partner}&apos;s goals</Label>
                <div className="mt-3 flex flex-col gap-3">
                  {goals.partner.map((goal) => {
                    const why = whys.byGoal(goal.id);
                    return (
                      <div key={goal.id} className="flex flex-col gap-1.5">
                        <GoalCard goal={goal} color={partnerColor[mode]} />
                        {why?.shared && <div className="px-2 text-sm italic text-[var(--mm-soft)]">💛 {t.partner}’s why: “{why.poster_line || why.why}”</div>}
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Partner's day */}
            <Card>
              <div className="mb-3 flex items-center gap-3">
                <Avatar name={t.partner} color={partnerColor[mode]} />
                <div className="flex-1">
                  <div className="font-extrabold">{t.partner}&apos;s day</div>
                  <div className="text-xs font-semibold text-[var(--mm-soft)]">
                    {data.partnerCheckin
                      ? <>energy {'●'.repeat(data.partnerCheckin.energy + 1)}{'○'.repeat(4 - data.partnerCheckin.energy)}</>
                      : 'no check-in yet'}
                  </div>
                </div>
              </div>
              <ul className="flex flex-col gap-2">
                {data.partnerTasks.length === 0 && <li className="text-sm text-[var(--mm-soft)]">No tasks yet today</li>}
                {data.partnerTasks.map((x) => (
                  <li key={x.id} className={`flex items-center gap-2 text-sm ${x.done ? 'text-[var(--mm-soft)] line-through' : ''}`}>
                    <span className="h-4 w-4 rounded-md border-2" style={{ borderColor: partnerColor[mode], background: x.done ? partnerColor[mode] : 'transparent' }} />
                    {x.text}
                  </li>
                ))}
              </ul>
              {data.partnerCheckin?.line && (
                <div className="mt-3 rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm">“{data.partnerCheckin.line}”</div>
              )}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <QuestionCard mode={mode} userId={userId} solo={solo} />

      {/* Wins */}
      <Card>
        <Label>Wins</Label>
        <ul className="mt-3 flex flex-col gap-3">
          {data.wins.length === 0 && <li className="text-sm text-[var(--mm-soft)]">Finish a task, a goal step or a 25-min focus and it shows up here</li>}
          {data.wins.filter((w) => data.canSee || w.who === 'you').map((w) => (
            <li key={`${w.kind}-${w.id}`} className="flex items-center gap-3">
              <Avatar name={w.who === 'you' ? t.user : t.partner} color={w.who === 'you' ? 'var(--mm-primary)' : partnerColor[mode]} size={32} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold">
                  {w.kind === 'goal' ? '🎯 ' : w.kind === 'focus' ? '⏱️ ' : ''}
                  {w.text}
                </div>
                <div className="text-[11px] text-[var(--mm-soft)]">
                  {w.ago}
                  {solo ? ` · 💗 ${t.companion} cheered` : w.who === 'you' && w.cheeredByThem ? ` · 💗 ${t.partner} cheered` : ''}
                </div>
              </div>
              {w.who === 'partner' && (
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  onClick={() => void data.actions.cheerWin(w)}
                  aria-label={w.cheered ? 'Undo cheer' : `Cheer ${t.partner}`}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl"
                  style={{ background: w.cheered ? 'var(--mm-primary)' : 'var(--mm-primary-soft)' }}
                >
                  {w.cheered ? '💗' : '🤍'}
                </motion.button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {!solo && <LettersCard mode={mode} userId={userId} />}
    </div>
  );
}
