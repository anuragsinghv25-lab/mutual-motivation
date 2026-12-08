'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Moon02Icon, Coffee01Icon } from '@hugeicons/core-free-icons';
import Mascot, { type MascotMood } from '../Mascot';
import SpringCheck from '../bits/SpringCheck';
import PulseHeart from '../bits/PulseHeart';
import ClickSpark, { type ClickSparkHandle } from '../bits/ClickSpark';
import { Card, Label, Avatar, World } from '../ui';
import { sampleTasks, partnerToday, journeyDay, rhythms, type Rhythm, type Task } from '@/lib/data';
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
  tracking,
  onCheckIn,
}: {
  mode: Exclude<Mode, 'neutral'>;
  rhythm: Rhythm;
  tracking: boolean;
  onCheckIn: () => void;
}) {
  const t = THEMES[mode];
  const key = `mm-tasks-${mode}`;
  // Only rendered after the intro (never during SSR), so localStorage is safe here.
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved) as Task[];
    } catch {}
    return sampleTasks[mode];
  });
  const [draft, setDraft] = useState('');
  const [minimum, setMinimum] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const sparkRef = useRef<ClickSparkHandle>(null);
  const partner = partnerToday[mode];

  const save = (next: Task[]) => {
    setTasks(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  };

  const toggle = (id: string, done: boolean) => {
    const next = tasks.map((x) => (x.id === id ? { ...x, done } : x));
    save(next);
    if (done && next.every((x) => x.done)) {
      setCelebrate(true);
      sparkRef.current?.spark();
      setTimeout(() => setCelebrate(false), 2600);
    }
  };

  const add = () => {
    if (!draft.trim() || tasks.length >= 3) return;
    save([...tasks, { id: `t${Date.now()}`, text: draft.trim(), done: false }]);
    setDraft('');
  };

  const doneCount = tasks.filter((x) => x.done).length;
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

      {/* Journey */}
      <Card delay={0.05}>
        <div className="flex items-end justify-between">
          <div>
            <Label>Your journey</Label>
            <div className="mt-1 text-2xl font-extrabold">
              Day {journeyDay[mode]} <span className="text-base font-semibold text-[var(--mm-soft)]">/ {journeyDay.total}</span>
            </div>
          </div>
          <div className="text-right text-xs font-semibold text-[var(--mm-soft)]">
            your {t.world}
            <br />is growing
          </div>
        </div>
        <World mode={mode} day={journeyDay[mode]} total={journeyDay.total} />
      </Card>

      {/* Tasks */}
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
              {tasks.map((x) => (
                <SpringCheck
                  key={x.id}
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
              All done! {t.partner} will see this 🎉
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* Partner */}
      <Card delay={0.15}>
        {tracking ? (
          <div className="flex items-start gap-3">
            <div className="relative">
              <Avatar name={t.partner} color={partnerColor[mode]} size={44} />
              {partner.studyingNow && (
                <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--mm-card)] bg-emerald-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <div className="font-extrabold">{t.partner}</div>
                <PulseHeart likedColor={partnerColor[mode]} pillColor="var(--mm-primary-soft)" textColor="var(--mm-ink)" size={34} count={2} label="Cheer" />
              </div>
              <div className="text-xs font-semibold text-[var(--mm-soft)]">
                {partner.tasksDone}/{partner.tasksTotal} tasks · {partner.focusMin}m focus
                {partner.studyingNow && <span className="text-emerald-500"> · studying now</span>}
              </div>
              <div className="mt-2 rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm">“{partner.note}”</div>
            </div>
          </div>
        ) : (
          <div className="text-center text-sm text-[var(--mm-soft)]">Tracking is off. Turn it on in Together to see each other.</div>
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
