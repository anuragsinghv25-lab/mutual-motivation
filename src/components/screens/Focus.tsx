'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Mascot from '../Mascot';
import HoldButton from '../bits/HoldButton';
import CountUp from '../bits/CountUp';
import { Card, Label, Avatar } from '../ui';
import { useCouple } from '@/lib/store';
import { LockedPartner } from '../Access';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';

const LENGTHS = [15, 25, 45];

export default function Focus({ mode }: { mode: Exclude<Mode, 'neutral'> }) {
  const t = THEMES[mode];
  const data = useCouple();
  const studying = data.partnerStudying;
  const [len, setLen] = useState(25);
  const [endsAt, setEndsAt] = useState<number | null>(null); // null = not running
  const [now, setNow] = useState(() => Date.now());
  const [together, setTogether] = useState(false);
  const running = endsAt !== null;
  const left = running ? Math.max(0, Math.round((endsAt - now) / 1000)) : len * 60;
  const studyingFor = studying ? Math.max(1, Math.round((now - studying.since) / 60000)) : 0;

  // Latest values for the ticking interval, without re-creating it.
  const latest = useRef({ len, together, actions: data.actions });
  useEffect(() => {
    latest.current = { len, together, actions: data.actions };
  });

  const stop = (minutesDone: number) => {
    const { len: l, together: w, actions } = latest.current;
    setEndsAt(null);
    actions.setStudying(false);
    if (minutesDone >= 1) void actions.logFocus(minutesDone, l, w);
  };
  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  });

  // Tick: drives the countdown and the partner's "minutes in".
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (endsAt !== null && t >= endsAt) stopRef.current(latest.current.len);
    }, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  const start = () => {
    setNow(Date.now());
    setEndsAt(Date.now() + len * 60_000);
    data.actions.setStudying(true);
  };

  const pick = (m: number) => {
    if (!running) setLen(m);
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
        {!data.canSee ? (
          <LockedPartner mode={mode} compact />
        ) : (
        <div className="flex items-center gap-3">
          <div className="relative">
            <Avatar name={t.partner} color={partnerColor[mode]} size={44} />
            {studying && (
              <span className="absolute inset-0 rounded-full border-2 border-emerald-400" style={{ animation: 'mm-pulse-ring 1.6s ease-out infinite' }} />
            )}
          </div>
          <div className="flex-1">
            <div className="font-extrabold">{studying ? `${t.partner} is focusing` : `${t.partner} is resting`}</div>
            <div className="text-xs font-semibold text-[var(--mm-soft)]">{studying ? `${studyingFor} min in · join for company` : 'Not studying right now'}</div>
          </div>
          {studying && (
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => setTogether((x) => !x)}
              className={`rounded-full px-4 py-2 text-sm font-bold ${together ? 'bg-emerald-400 text-white' : 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]'}`}
            >
              {together ? 'Together ✓' : 'Join'}
            </motion.button>
          )}
        </div>
        )}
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
            <button
              onClick={() => stop(Math.floor((len * 60 - left) / 60))}
              className="rounded-full bg-[var(--mm-primary-soft)] px-8 py-3 font-bold text-[var(--mm-primary-ink)]"
            >
              End session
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
              onHold={start}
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
              <CountUp to={data.myFocusToday} duration={1.2} /> <span className="text-base font-semibold text-[var(--mm-soft)]">min</span>
            </div>
          </div>
          {data.canSee && (
          <div className="text-right">
            <Label>{t.partner}</Label>
            <div className="mt-1 text-3xl font-extrabold" style={{ color: partnerColor[mode] }}>
              <CountUp to={data.partnerFocusToday} duration={1.2} /> <span className="text-base font-semibold text-[var(--mm-soft)]">min</span>
            </div>
          </div>
          )}
        </div>
      </Card>
    </div>
  );
}
