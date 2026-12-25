'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Mascot from '../Mascot';
import HoldButton from '../bits/HoldButton';
import CountUp from '../bits/CountUp';
import { Card, Label, Avatar } from '../ui';
import { useCouple } from '@/lib/store';
import { LockedPartner } from '../Access';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';
import { useFocusTimer, setFocusTimer } from '@/lib/focusTimer';

/** First timer: ask once for notification permission so we can say when it ends. */
async function askToNotify() {
  try {
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  } catch {}
}

const LENGTHS = [15, 25, 45];

export default function Focus({ mode }: { mode: Exclude<Mode, 'neutral'> }) {
  const t = THEMES[mode];
  const data = useCouple();
  const studying = data.partnerStudying;
  const timer = useFocusTimer(); // lives outside this screen, so switching tabs never resets it
  const [pickedLen, setLen] = useState(25);
  const [pickedTogether, setTogether] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const running = timer !== null;
  const len = timer?.len ?? pickedLen;
  const together = timer?.together ?? pickedTogether;
  const endsAt = timer?.endsAt ?? null;
  const left = endsAt !== null ? Math.max(0, Math.round((endsAt - now) / 1000)) : len * 60;
  const studyingFor = studying ? Math.max(1, Math.round((now - studying.since) / 60000)) : 0;

  // Tick for the countdown and the partner's "minutes in". Finishing is done by
  // <FocusRunner/>, which keeps running on every tab.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const stop = (minutesDone: number) => {
    if (!timer) return;
    setFocusTimer(null);
    data.actions.setStudying(false);
    void data.actions.endFocusEarly(minutesDone, timer.len, timer.together);
  };

  const start = () => {
    const t0 = Date.now();
    setNow(t0);
    const next = { endsAt: t0 + len * 60_000, len, together };
    setFocusTimer(next);
    data.actions.setStudying(true);
    void data.actions.startFocusTimer(next.endsAt, next.len, next.together);
    void askToNotify();
  };

  const [customOpen, setCustomOpen] = useState(false);
  const isCustom = !LENGTHS.includes(len) || customOpen;
  const pick = (m: number) => {
    if (running) return;
    setLen(m);
    setCustomOpen(false);
  };
  const setCustom = (m: number) => {
    if (running) return;
    setLen(Math.min(180, Math.max(1, Math.round(m) || 1)));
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
              onClick={() => !running && setTogether((x) => !x)}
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

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {LENGTHS.map((m) => (
            <button
              key={m}
              onClick={() => pick(m)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                len === m && !isCustom ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]'
              }`}
            >
              {m}m
            </button>
          ))}
          <button
            onClick={() => !running && setCustomOpen((o) => !o || !LENGTHS.includes(len))}
            className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
              isCustom ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]'
            }`}
          >
            {isCustom && !customOpen ? `${len}m` : 'Custom'}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {customOpen && !running && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 flex items-center gap-3 overflow-hidden"
            >
              <button onClick={() => setCustom(len - 5)} aria-label="5 minutes less" className="grid h-11 w-11 place-items-center rounded-full bg-[var(--mm-primary-soft)] text-xl font-bold text-[var(--mm-primary-ink)]">
                −
              </button>
              <label className="flex items-baseline gap-1">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={180}
                  value={len}
                  onChange={(e) => setCustom(Number(e.target.value))}
                  aria-label="Minutes"
                  className="w-16 rounded-xl bg-[var(--mm-primary-soft)] py-2 text-center text-2xl font-extrabold outline-none"
                />
                <span className="text-sm font-bold text-[var(--mm-soft)]">min</span>
              </label>
              <button onClick={() => setCustom(len + 5)} aria-label="5 minutes more" className="grid h-11 w-11 place-items-center rounded-full bg-[var(--mm-primary-soft)] text-xl font-bold text-[var(--mm-primary-ink)]">
                +
              </button>
              <button onClick={() => setCustomOpen(false)} className="rounded-full bg-[var(--mm-primary)] px-4 py-2 text-sm font-bold text-white">
                Set
              </button>
            </motion.div>
          )}
        </AnimatePresence>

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
