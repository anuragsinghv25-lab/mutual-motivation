'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SoftAurora from './bits/SoftAurora';
import { LoadingScreen, GreetScreen, JourneyScreen } from './Intro';
import BottomNav, { type Tab } from './BottomNav';
import Today from './screens/Today';
import Focus from './screens/Focus';
import Together from './screens/Together';
import Comfort from './screens/Comfort';
import { CheckInSheet, FeedbackSheet } from './Sheets';
import { THEMES, type Mode } from '@/lib/theme';
import type { Rhythm } from '@/lib/data';

type Phase = 'loading' | 'greet' | 'journey' | 'app';

export default function App() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [mode, setMode] = useState<Mode>('neutral');
  const [tab, setTab] = useState<Tab>('today');
  const [rhythm, setRhythm] = useState<Rhythm>('steady');
  const [tracking, setTracking] = useState(true);
  const [checkIn, setCheckIn] = useState(false);
  const [review, setReview] = useState(false);

  // Mode tokens live on <html> so portalled sheets pick them up too.
  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(THEMES[mode].vars)) root.style.setProperty(k, v);
    root.style.colorScheme = mode === 'him' ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', THEMES[mode].vars['--mm-bg']);
  }, [mode]);

  const onLoaded = useCallback(() => setPhase('greet'), []);

  const pick = (m: Mode) => {
    setMode(m);
    setPhase('journey');
  };

  const user = mode === 'neutral' ? null : mode;
  const theme = THEMES[mode];

  return (
    <div className="mm-root relative min-h-dvh overflow-hidden">
      {/* Background aurora, re-keyed per mode so colours swap smoothly */}
      <AnimatePresence>
        <motion.div
          key={mode}
          className="pointer-events-none fixed inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: mode === 'him' ? 0.75 : 0.55 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2 }}
        >
          <SoftAurora
            color1={theme.aurora[0]}
            color2={theme.aurora[1]}
            lightMode={theme.auroraLight}
            speed={0.5}
            brightness={mode === 'him' ? 1 : 0.9}
            enableMouseInteraction={false}
          />
        </motion.div>
      </AnimatePresence>

      <main className="relative mx-auto flex min-h-dvh w-full max-w-[440px] flex-col">
        <AnimatePresence mode="wait">
          {phase === 'loading' && <LoadingScreen key="loading" onDone={onLoaded} />}
          {phase === 'greet' && <GreetScreen key="greet" onPick={pick} />}
          {phase === 'journey' && user && (
            <motion.div key="journey" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <JourneyScreen mode={user} onDone={() => setPhase('app')} />
            </motion.div>
          )}
          {phase === 'app' && user && (
            <motion.div key="app" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {/* top bar */}
              <div className="flex items-center justify-between px-5 pt-[max(14px,env(safe-area-inset-top))]">
                <button
                  onClick={() => {
                    setMode(mode === 'her' ? 'him' : 'her');
                    setTab('today');
                  }}
                  className="mm-glass rounded-full px-3 py-1.5 text-xs font-bold text-[var(--mm-soft)]"
                  title="Prototype only: peek at the other side"
                >
                  {mode === 'her' ? '👀 Anurag’s side' : '👀 Neha’s side'}
                </button>
                <button onClick={() => setReview(true)} className="rounded-full bg-[var(--mm-ink)] px-3 py-1.5 text-xs font-bold text-[var(--mm-bg)]">
                  💬 Review
                </button>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${tab}-${mode}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="flex-1 px-5 pb-32 pt-3"
                >
                  {tab === 'today' && <Today mode={user} rhythm={rhythm} tracking={tracking} onCheckIn={() => setCheckIn(true)} />}
                  {tab === 'focus' && <Focus mode={user} />}
                  {tab === 'together' && <Together mode={user} tracking={tracking} setTracking={setTracking} />}
                  {tab === 'momo' && <Comfort mode={user} rhythm={rhythm} setRhythm={setRhythm} />}
                </motion.div>
              </AnimatePresence>

              <BottomNav tab={tab} setTab={setTab} />
              <CheckInSheet mode={user} open={checkIn} onOpenChange={setCheckIn} />
              <FeedbackSheet mode={user} open={review} onOpenChange={setReview} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
