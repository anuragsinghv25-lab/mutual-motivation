'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Moon02Icon, Coffee01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import Mascot, { type MascotMood } from '../Mascot';
import SpringCheck from '../bits/SpringCheck';
import PulseHeart from '../bits/PulseHeart';
import ClickSpark, { type ClickSparkHandle } from '../bits/ClickSpark';
import { Card, Label, Avatar, World } from '../ui';
import { rhythms, type Rhythm } from '@/lib/data';
import { useCouple } from '@/lib/store';
import { useProgress, fmtMin } from '@/lib/progress';
import { PUZZLE_INFO, puzzleKindFor } from '@/lib/games';
import { istDay } from '@/lib/supabase';
import { useGoals } from '@/lib/goals';
import { SharingStatus, LockedPartner, ViewingUntil } from '../Access';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';

const moodFor: Record<Rhythm, MascotMood> = {
  thriving: 'cheer',
  steady: 'happy',
  slipping: 'happy',
  struggling: 'hug',
  comeback: 'cheer',
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Today({
  mode,
  rhythm,
  onCheckIn,
  onOpenProgress,
  onOpenGames,
  userId,
  gettingStarted,
}: {
  mode: Exclude<Mode, 'neutral'>;
  rhythm: Rhythm;
  onCheckIn: () => void;
  onOpenProgress: () => void;
  onOpenGames: () => void;
  userId: string | null;
  gettingStarted?: (progress: ReturnType<typeof useProgress>) => React.ReactNode;
}) {
  const progress = useProgress(userId, mode);
  const t = THEMES[mode];
  const data = useCouple();
  const goals = useGoals();
  const tasks = data.myTasks;
  const [draft, setDraft] = useState('');
  const [minimum, setMinimum] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const sparkRef = useRef<ClickSparkHandle>(null);

  const toggle = (id: string, done: boolean) => {
    const next = tasks.map((x) => (x.id === id ? { ...x, done } : x));
    void data.actions.toggleTask(id, done);
    if (done && next.every((x) => x.done)) {
      setCelebrate(true);
      sparkRef.current?.spark();
      setTimeout(() => setCelebrate(false), 2600);
    }
  };

  const add = () => {
    if (!draft.trim() || tasks.length >= 3) return;
    void data.actions.addTask(draft.trim());
    setDraft('');
  };

  const doneCount = tasks.filter((x) => x.done).length;
  const partnerDone = data.partnerTasks.filter((x) => x.done).length;
  const r = rhythms[rhythm];

  return (
    <ClickSpark ref={sparkRef} sparkColor={t.spark} sparkCount={16} sparkRadius={90} shape="star" className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <div className="text-sm font-medium text-[var(--mm-soft)]">{greeting()},</div>
          <div className="text-[34px] font-extrabold leading-none tracking-tight">{t.user}</div>
          <motion.div
            key={rhythm}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mm-chip mt-3 inline-flex items-center gap-1"
          >
            {r.emoji} {r.label}
          </motion.div>
        </div>
        <Mascot mode={mode} mood={celebrate ? 'cheer' : moodFor[rhythm]} size={104} />
      </div>

      {gettingStarted?.(progress)}

      {/* Journey → Progress */}
      <motion.button whileTap={{ scale: 0.98 }} onClick={onOpenProgress} className="block w-full text-left">
        <Card delay={0.05}>
          <div className="flex items-end justify-between">
            <div>
              <Label>Your journey</Label>
              <div className="mt-1 text-2xl font-extrabold">
                {progress ? progress.showedUp : '–'} <span className="text-base font-semibold text-[var(--mm-soft)]">days showed up</span>
              </div>
              {progress && (
                <div className="mt-0.5 text-xs font-semibold text-[var(--mm-soft)]">
                  {progress.week.sessions} focus {progress.week.sessions === 1 ? 'session' : 'sessions'} · {fmtMin(progress.week.minutes)} this week
                </div>
              )}
            </div>
            <div className="text-right text-xs font-semibold text-[var(--mm-soft)]">
              your {t.world}
              <br />is growing
            </div>
          </div>
          <World mode={mode} day={Math.max(1, progress?.showedUp ?? 1)} total={66} />
          <div className="mt-2 flex items-center justify-between text-sm font-bold text-[var(--mm-primary-ink)]">
            <span>See your progress</span>
            <span>→</span>
          </div>
        </Card>
      </motion.button>

      {/* Brain break */}
      <motion.button whileTap={{ scale: 0.98 }} onClick={onOpenGames} className="mm-card flex w-full items-center gap-3 p-4 text-left">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--mm-primary-soft)] text-2xl">{PUZZLE_INFO[puzzleKindFor(istDay())].emoji}</div>
        <div className="flex-1">
          <div className="font-extrabold">Brain break</div>
          <div className="text-xs font-semibold text-[var(--mm-soft)]">Today: {PUZZLE_INFO[puzzleKindFor(istDay())].name.toLowerCase()} + a 60 s sprint</div>
        </div>
        <span className="text-sm font-bold text-[var(--mm-primary-ink)]">Play →</span>
      </motion.button>

      {/* Tasks */}
      <div id="today-tasks" className="scroll-mt-4" />
      <Card delay={0.1}>
        <div className="mb-3 flex items-center justify-between">
          <Label>Today · {minimum ? 'minimum day' : `${doneCount}/${tasks.length}`}</Label>
          <button
            onClick={() => setMinimum((m) => !m)}
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
              minimum ? 'bg-[var(--mm-primary)] text-white' : 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]'
            }`}
          >
            <HugeiconsIcon icon={Coffee01Icon} size={14} /> 2-min day
          </button>
        </div>

        <AnimatePresence initial={false}>
          {minimum ? (
            <motion.div key="min" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <SpringCheck
                label="Open my notes for 2 minutes"
                color="var(--mm-ink)"
                fillColor="var(--mm-primary)"
                checkColor="#ffffff"
                fontSize={16}
                boxSize={26}
              />
              <p className="mt-2 text-xs text-[var(--mm-soft)]">Rough day? This still counts. Streak safe 💛</p>
            </motion.div>
          ) : (
            <motion.div key="full" className="flex flex-col gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {tasks.length === 0 && (
                <p className="text-sm text-[var(--mm-soft)]">What are today&apos;s 3 tiny steps?</p>
              )}
              {tasks.map((x) => (
                <div key={x.id} className="group flex items-center justify-between gap-2">
                <SpringCheck
                  label={x.text}
                  checked={x.done}
                  onChange={(d) => toggle(x.id, d)}
                  color="var(--mm-ink)"
                  fillColor="var(--mm-primary)"
                checkColor="#ffffff"
                  fontSize={16}
                  boxSize={26}
                  boxRadius={mode === 'her' ? 9 : 6}
                />
                {!x.done && (
                  <button
                    onClick={() => void data.actions.removeTask(x.id)}
                    aria-label={`Remove ${x.text}`}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--mm-soft)] opacity-40 hover:opacity-100"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={14} />
                  </button>
                )}
                </div>
              ))}
              {tasks.length < 3 && (
                <div className="flex items-center gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && add()}
                    placeholder="Add a task…"
                    className="h-10 flex-1 rounded-xl bg-[var(--mm-primary-soft)] px-3 text-sm outline-none placeholder:text-[var(--mm-soft)]"
                  />
                  <button onClick={add} className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--mm-primary)] text-white">
                    <HugeiconsIcon icon={Add01Icon} size={18} />
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {celebrate && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="mt-3 rounded-2xl bg-[var(--mm-primary-soft)] p-3 text-center text-sm font-bold text-[var(--mm-primary-ink)]"
            >
              All 3 done! {t.companion} is proud 🎉
            </motion.div>
          )}
        </AnimatePresence>

        <SharingStatus mode={mode} />
      </Card>

      {/* From your goals */}
      {goals.todayTasks.length > 0 && (
        <Card delay={0.12}>
          <Label>From your goals</Label>
          <div className="mt-3 flex flex-col gap-3">
            {goals.todayTasks.map((x) => (
              <div key={x.id}>
                <SpringCheck
                  label={x.text}
                  checked={x.status === 'done'}
                  onChange={(d) => void goals.toggleTask(x.id, d)}
                  color="var(--mm-ink)"
                  fillColor="var(--mm-accent)"
                  checkColor="#ffffff"
                  fontSize={15}
                  boxSize={24}
                  boxRadius={mode === 'her' ? 8 : 6}
                />
                <div className="ml-9 mt-0.5 text-[11px] font-semibold text-[var(--mm-soft)]">
                  {x.carried ? '↩︎ from yesterday · ' : ''}
                  {x.track ? `${x.track} · ` : ''}
                  {x.goalTitle}
                  {x.minutes ? ` · ${x.minutes}m` : ''}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Partner */}
      <Card delay={0.15}>
        {data.canSee ? (
          <div className="flex items-start gap-3">
            <div className="relative">
              <Avatar name={t.partner} color={partnerColor[mode]} size={44} />
              {data.partnerStudying && (
                <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--mm-card)] bg-emerald-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <div className="font-extrabold">{t.partner}</div>
                <PulseHeart
                  likedColor={partnerColor[mode]}
                  pillColor="var(--mm-primary-soft)"
                  textColor="var(--mm-ink)"
                  size={34}
                  showCount={false}
                  label={`Cheer ${t.partner}`}
                  onChange={(liked) => liked && void data.actions.cheer()}
                />
              </div>
              <div className="text-xs font-semibold text-[var(--mm-soft)]">
                {partnerDone}/{data.partnerTasks.length} tasks · {data.partnerFocusToday}m focus
                {data.partnerStudying && <span className="text-emerald-500"> · studying now</span>}
              </div>
              <div className="mt-2"><ViewingUntil /></div>
              {data.partnerCheckin?.line && (
                <div className="mt-2 rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm">“{data.partnerCheckin.line}”</div>
              )}
            </div>
          </div>
        ) : (
          <LockedPartner mode={mode} />
        )}
      </Card>

      {/* Night check-in */}
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={onCheckIn}
        className="mm-glass flex items-center justify-center gap-2 rounded-full py-4 font-bold"
      >
        <HugeiconsIcon icon={Moon02Icon} size={20} /> Night check-in
      </motion.button>
    </ClickSpark>
  );
}
