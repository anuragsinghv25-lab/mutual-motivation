'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { LockIcon, Mail01Icon, EyeIcon } from '@hugeicons/core-free-icons';
import { LockedPartner, ViewingUntil } from '../Access';
import PulseHeart from '../bits/PulseHeart';
import { Card, Label, Avatar } from '../ui';
import { questionOfDay } from '@/lib/data';
import { useCouple } from '@/lib/store';
import { useGoals } from '@/lib/goals';
import { GoalCard } from './Goals';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';

export default function Together({ mode }: { mode: Exclude<Mode, 'neutral'> }) {
  const t = THEMES[mode];
  const data = useCouple();
  const goals = useGoals();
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
  const [answer, setAnswer] = useState('');
  const [answered, setAnswered] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="pt-2 text-[34px] font-extrabold leading-none tracking-tight">Together</div>

      {/* Access */}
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
                  {goals.partner.map((goal) => (
                    <GoalCard key={goal.id} goal={goal} color={partnerColor[mode]} />
                  ))}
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

      {/* Question every few days */}
      <Card>
        <div className="flex items-center justify-between">
          <Label>Question · level {questionOfDay.level}</Label>
          <span className="mm-chip">every 2–3 days</span>
        </div>
        <p className="mt-3 text-lg font-bold leading-snug">{questionOfDay.text}</p>
        {!answered ? (
          <div className="mt-3 flex flex-col gap-2">
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={2}
              placeholder="Your answer…"
              className="resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm outline-none placeholder:text-[var(--mm-soft)]"
            />
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-xs font-semibold text-[var(--mm-soft)]">
                <HugeiconsIcon icon={LockIcon} size={14} /> {t.partner} answered · hidden till you do
              </span>
              <button
                onClick={() => answer.trim() && setAnswered(true)}
                className="rounded-full bg-[var(--mm-primary)] px-4 py-2 text-sm font-bold text-white"
              >
                Reveal
              </button>
            </div>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex flex-col gap-2">
            <div className="self-end rounded-2xl rounded-br-md bg-[var(--mm-primary)] px-3 py-2 text-sm text-white">{answer}</div>
            <div className="self-start rounded-2xl rounded-bl-md px-3 py-2 text-sm text-white" style={{ background: partnerColor[mode] }}>
              {mode === 'her' ? 'You laughing at my terrible joke on the call 😄' : 'Finishing chapter 4 and your voice note after 😊'}
            </div>
          </motion.div>
        )}
      </Card>

      {/* Wins */}
      <Card>
        <Label>Wins</Label>
        <ul className="mt-3 flex flex-col gap-3">
          {data.wins.length === 0 && <li className="text-sm text-[var(--mm-soft)]">Finish a task and it shows up here</li>}
          {data.wins.filter((w) => data.canSee || w.who === 'you').map((w, k) => (
            <li key={k} className="flex items-center gap-3">
              <Avatar name={w.who === 'you' ? t.user : t.partner} color={w.who === 'you' ? 'var(--mm-primary)' : partnerColor[mode]} size={32} />
              <div className="flex-1">
                <div className="text-sm font-bold">{w.text}</div>
                <div className="text-[11px] text-[var(--mm-soft)]">{w.ago}</div>
              </div>
              <PulseHeart size={30} showCount={false} likedColor="var(--mm-primary)" pillColor="var(--mm-primary-soft)" textColor="var(--mm-ink)" />
            </li>
          ))}
        </ul>
      </Card>

      {/* Sunday letter */}
      <Card>
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--mm-accent-soft)]" style={{ color: 'var(--mm-accent)' }}>
            <HugeiconsIcon icon={Mail01Icon} size={22} />
          </div>
          <div className="flex-1">
            <div className="font-extrabold">Sunday letter</div>
            <div className="text-xs font-semibold text-[var(--mm-soft)]">Wins · misses · next week&apos;s top 3 — opens Sunday</div>
          </div>
        </div>
      </Card>
    </div>
  );
}
