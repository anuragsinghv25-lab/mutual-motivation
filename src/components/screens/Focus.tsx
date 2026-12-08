'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Mascot from '../Mascot';
import HoldButton from '../bits/HoldButton';
import CountUp from '../bits/CountUp';
import { Card, Label, Avatar } from '../ui';
import { partnerToday } from '@/lib/data';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';

const LENGTHS = [15, 25, 45];

export default function Focus({ mode }: { mode: Exclude<Mode, 'neutral'> }) {
  const t = THEMES[mode];
  const p = partnerToday[mode];
  const [len, setLen] = useState(25);
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [together, setTogether] = useState(false);
  const [total, setTotal] = useState(mode === 'her' ? 50 : 85);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          setTotal((x) => x + len);
          return len * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, len]);

  const pick = (m: number) => {
    if (running) return;
    setLen(m);
    setLeft(m * 60);
  };

  const pct = 1 - left / (len * 60);
  const R = 118;
  const C = 2 * Math.PI * R;
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <div className="flex flex-col gap-4">
      <div className="pt-2 text-[34px] font-extrabold leading-none tracking-tight">Focus</div>

      {/* Presence */}
      <Card>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Avatar name={t.partner} color={partnerColor[mode]} size={44} />
            {p.studyingNow && (
              <span className="absolute inset-0 rounded-full border-2 border-emerald-400" style={{ animation: 'mm-pulse-ring 1.6s ease-out infinite' }} />
            )}
          </div>
          <div className="flex-1">
            <div className="font-extrabold">{p.studyingNow ? `${t.partner} is focusing` : `${t.partner} is resting`}</div>
            <div className="text-xs font-semibold text-[var(--mm-soft)]">{p.studyingNow ? `${p.studyingFor} min in · join for company` : 'You can start and they’ll get a nudge'}</div>
          </div>
          {p.studyingNow && (
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => setTogether((x) => !x)}
              className={`rounded-full px-4 py-2 text-sm font-bold ${together ? 'bg-emerald-400 text-white' : 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]'}`}
            >
              {together ? 'Together ✓' : 'Join'}
            </motion.button>
          )}
        </div>
      </Card>

      {/* Timer */}
      <div className="mm-card flex flex-col items-center px-5 pb-6 pt-6">
        <div className="relative grid place-items-center" style={{ width: 280, height: 280 }}>
          <svg width="280" height="280" className="absolute inset-0 -rotate-90">
            <circle cx="140" cy="140" r={R} stroke="var(--mm-primary-soft)" strokeWidth="14" fill="none" />
            <motion.circle
              cx="140"
              cy="140"
              r={R}
              stroke="var(--mm-primary)"
              strokeWidth="14"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={C}
              animate={{ strokeDashoffset: C * (1 - pct) }}
              transition={{ ease: 'linear', duration: 0.9 }}
            />
          </svg>
          <div className="flex flex-col items-center">
            <Mascot mode={mode} mood={running ? 'focus' : 'happy'} size={92} float={!running} />
            <div className="mt-1 text-[52px] font-extrabold tabular-nums leading-none tracking-tight">
              {mm}:{ss}
            </div>
            <AnimatePresence>
              {together && running && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-1 text-xs font-bold text-emerald-500">
                  studying with {t.partner}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          {LENGTHS.map((m) => (
            <button
              key={m}
              onClick={() => pick(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                len === m ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]'
              }`}
            >
              {m}m
            </button>
          ))}
        </div>

        <div className="mt-5">
          {running ? (
            <button onClick={() => setRunning(false)} className="rounded-full bg-[var(--mm-primary-soft)] px-8 py-3 font-bold text-[var(--mm-primary-ink)]">
              Pause
            </button>
          ) : (
            <HoldButton
              size="lg"
              holdTime={900}
              backgroundColor="var(--mm-primary-soft)"
              fillColor="var(--mm-primary)"
              textColor="var(--mm-primary-ink)"
              fillTextColor="#ffffff"
              doneLabel="Let's go!"
              resetAfter={600}
              onHold={() => setRunning(true)}
              glow
            >
              Hold to start
            </HoldButton>
          )}
        </div>
      </div>

      {/* Today total */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <Label>Focused today</Label>
            <div className="mt-1 text-3xl font-extrabold">
              <CountUp to={total} duration={1.2} /> <span className="text-base font-semibold text-[var(--mm-soft)]">min</span>
            </div>
          </div>
          <div className="text-right">
            <Label>{t.partner}</Label>
            <div className="mt-1 text-3xl font-extrabold" style={{ color: partnerColor[mode] }}>
              <CountUp to={p.focusMin} duration={1.2} /> <span className="text-base font-semibold text-[var(--mm-soft)]">min</span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
