'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Mascot from '../Mascot';
import Stack from '../bits/Stack';
import { Card, Label } from '../ui';
import { FeelingsCard } from '../Companion';
import { useCompanionNote } from '@/lib/companion';
import { comfortCards, rhythms, type Rhythm } from '@/lib/data';
import { THEMES, type Mode } from '@/lib/theme';

const order: Rhythm[] = ['thriving', 'steady', 'slipping', 'struggling', 'comeback'];

export default function Comfort({
  mode,
  rhythm,
  setRhythm,
  userId,
  reason,
}: {
  mode: Exclude<Mode, 'neutral'>;
  rhythm: Rhythm;
  setRhythm: (r: Rhythm) => void;
  userId: string | null;
  reason?: string;
}) {
  const r = rhythms[rhythm];
  const note = useCompanionNote(userId, rhythm, reason ?? '');
  const [hug, setHug] = useState(false);
  const [fixed, setFixed] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="pt-2 text-[34px] font-extrabold leading-none tracking-tight">{THEMES[mode].companion}</div>

      {/* How Momo reads you */}
      <Card>
        <Label>How you seem lately</Label>
        <AnimatePresence mode="wait">
          <motion.div key={rhythm} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <div className="mt-3 flex items-center gap-3">
              <Mascot mode={mode} mood={rhythm === 'struggling' ? 'hug' : rhythm === 'thriving' || rhythm === 'comeback' ? 'cheer' : 'happy'} size={84} float={false} />
              <div className="flex-1">
                <div className="text-xl font-extrabold">
                  {r.emoji} {r.label}
                </div>
                <div className="text-xs text-[var(--mm-soft)]">{userId && reason ? reason : r.read}</div>
              </div>
            </div>
            <div className="mt-3 rounded-2xl bg-[var(--mm-primary-soft)] p-4 text-[15px] font-semibold leading-snug">{note ?? r.response}</div>
          </motion.div>
        </AnimatePresence>
        <div className="mt-3 flex items-center justify-between">
          <button
            onClick={() => (rhythm === 'struggling' ? setHug(true) : null)}
            className="rounded-full bg-[var(--mm-primary)] px-4 py-2 text-sm font-bold text-white"
          >
            {r.action}
          </button>
          <button onClick={() => setFixed(true)} className="text-xs font-semibold text-[var(--mm-soft)] underline underline-offset-4">
            {fixed ? `Thanks — ${THEMES[mode].companion} will learn 💛` : 'Not quite?'}
          </button>
        </div>
      </Card>

      <FeelingsCard mode={mode} userId={userId} onHug={() => setHug(true)} />

      {/* Demo only: preview states */}
      {!userId && <div>
        <div className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">Preview · how {THEMES[mode].companion} responds</div>
        <div className="mm-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {order.map((k) => (
            <button
              key={k}
              onClick={() => {
                setRhythm(k);
                setFixed(false);
              }}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                rhythm === k ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'mm-glass'
              }`}
            >
              {rhythms[k].emoji} {rhythms[k].label}
            </button>
          ))}
        </div>
      </div>}

      {/* Comfort cards */}
      <div>
        <div className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">Swipe for a little comfort</div>
        <div className="relative mx-auto" style={{ width: 290, height: 230 }}>
          <Stack
            visible={3}
            spread={0.5}
            radius={mode === 'her' ? 28 : 18}
            sendToBackOnClick
            cards={comfortCards.map((c, k) => (
              <div
                key={k}
                className="flex h-full w-full flex-col justify-between p-6"
                style={{
                  background:
                    mode === 'her'
                      ? ['#FFE4EF', '#F3E8FF', '#FFF1F2', '#FDF2F8', '#EDE9FE'][k % 5]
                      : ['#0F1B3D', '#0B2540', '#111A33', '#0E2A47', '#13203F'][k % 5],
                  color: 'var(--mm-ink)',
                }}
              >
                <div className="text-xs font-bold uppercase tracking-[0.18em] opacity-60">{c.kind === 'hug' ? '🤗 hug' : '✿ note'}</div>
                <div>
                  <div className="text-lg font-extrabold">{c.title}</div>
                  <p className="mt-2 text-[15px] leading-relaxed opacity-80">{c.body}</p>
                </div>
                <div className="text-right text-xs font-semibold opacity-50">— {THEMES[mode].companion}</div>
              </div>
            ))}
          />
        </div>
      </div>

      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => setHug(true)}
        className="mt-1 rounded-full bg-[var(--mm-primary)] py-4 text-lg font-bold text-white shadow-[var(--mm-shadow)]"
      >
        I need a hug 🤗
      </motion.button>

      <AnimatePresence>{hug && <HugOverlay mode={mode} onClose={() => setHug(false)} />}</AnimatePresence>
    </div>
  );
}

/** Full-screen hug: Momo hugs you while a circle guides slow breathing. */
function HugOverlay({ mode, onClose }: { mode: Exclude<Mode, 'neutral'>; onClose: () => void }) {
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  useEffect(() => {
    const id = setInterval(() => setPhase((p) => (p === 'in' ? 'out' : 'in')), 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-8 text-center"
      style={{ background: mode === 'her' ? 'rgba(255,228,239,0.97)' : 'rgba(8,13,26,0.97)' }}
      onClick={onClose}
    >
      <div className="relative grid place-items-center">
        <motion.div
          className="absolute rounded-full"
          style={{ background: 'var(--mm-primary)', opacity: 0.18 }}
          animate={{ width: phase === 'in' ? 300 : 190, height: phase === 'in' ? 300 : 190 }}
          transition={{ duration: 4, ease: 'easeInOut' }}
        />
        <Mascot mode={mode} mood="hug" size={220} scene />
      </div>
      <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-10 text-2xl font-extrabold">
        {phase === 'in' ? 'Breathe in…' : 'And out…'}
      </motion.div>
      <p className="mt-3 max-w-[280px] text-[15px] leading-relaxed text-[var(--mm-soft)]">
        Like a mother&apos;s hug — nothing to fix right now. You are safe, and you are enough. {THEMES[mode].partner} is rooting for you.
      </p>
      <div className="mt-10 text-xs font-semibold text-[var(--mm-soft)]">tap anywhere when you&apos;re ready</div>
    </motion.div>
  );
}
