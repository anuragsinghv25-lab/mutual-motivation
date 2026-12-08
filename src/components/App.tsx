'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SoftAurora from './bits/SoftAurora';
import { LoadingScreen, GreetScreen, JourneyScreen, LoginScreen, SetPinScreen } from './Intro';
import BottomNav, { type Tab } from './BottomNav';
import Today from './screens/Today';
import Focus from './screens/Focus';
import Together from './screens/Together';
import Comfort from './screens/Comfort';
import { CheckInSheet, FeedbackSheet, AccountSheet } from './Sheets';
import { AccessPrompt } from './Access';
import { THEMES, type Mode } from '@/lib/theme';
import type { Rhythm } from '@/lib/data';
import { supabase, isLive, LOGIN_EMAIL } from '@/lib/supabase';
import { CoupleProvider, type Side } from '@/lib/store';

type Phase = 'loading' | 'greet' | 'login' | 'setpin' | 'journey' | 'app';

/** Looks up the signed-in user's side and whether they've seen the intro. */
async function loadProfile(userId: string): Promise<{ side: Side; onboarded: boolean; mustSetPin: boolean } | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('profiles').select('side, onboarded, must_set_pin').eq('id', userId).maybeSingle();
  return data ? { side: data.side as Side, onboarded: data.onboarded, mustSetPin: data.must_set_pin } : null;
}

/** Sets the signed-in user's PIN (it's their Supabase password). */
async function savePin(pin: string): Promise<string | null> {
  if (!supabase) return 'Not connected';
  const { error } = await supabase.auth.updateUser({ password: pin });
  if (error) return /different/i.test(error.message) ? 'That’s your current PIN — pick a new one.' : 'Couldn’t save that PIN. Try another?';
  return null;
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [mode, setMode] = useState<Mode>('neutral');
  const [userId, setUserId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [rhythm, setRhythm] = useState<Rhythm>('steady');
  const [checkIn, setCheckIn] = useState(false);
  const [review, setReview] = useState(false);
  const [account, setAccount] = useState(false);
  const [onboarded, setOnboarded] = useState(false);

  // Mode tokens live on <html> so portalled sheets pick them up too.
  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(THEMES[mode].vars)) root.style.setProperty(k, v);
    root.style.colorScheme = mode === 'him' ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[mode].vars['--mm-bg']);
  }, [mode]);

  const enter = useCallback(async (uid: string) => {
    const profile = await loadProfile(uid);
    if (!profile) return 'This login isn’t linked to the app yet.';
    setUserId(uid);
    setMode(profile.side);
    setOnboarded(profile.onboarded);
    setPhase(profile.mustSetPin ? 'setpin' : profile.onboarded ? 'app' : 'journey');
    return null;
  }, []);

  const onLoaded = useCallback(async () => {
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        const err = await enter(data.session.user.id);
        if (!err) return;
      }
    }
    setPhase('greet');
  }, [enter]);

  const pick = (m: Mode) => {
    setMode(m);
    setPhase(isLive ? 'login' : 'journey');
  };

  const signIn = async (pin: string) => {
    if (!supabase || mode === 'neutral') return 'Not connected';
    const { data, error } = await supabase.auth.signInWithPassword({ email: LOGIN_EMAIL[mode], password: pin });
    if (error || !data.user) return 'Hmm, that’s not it. Try again?';
    return enter(data.user.id);
  };

  const setFirstPin = async (pin: string) => {
    const err = await savePin(pin);
    if (err) return err;
    if (supabase && userId) await supabase.from('profiles').update({ must_set_pin: false }).eq('id', userId);
    setPhase(onboarded ? 'app' : 'journey');
    return null;
  };

  const finishJourney = async () => {
    setPhase('app');
    if (supabase && userId) await supabase.from('profiles').update({ onboarded: true }).eq('id', userId);
  };

  const signOut = async () => {
    setAccount(false);
    await supabase?.auth.signOut();
    setUserId(null);
    setMode('neutral');
    setTab('today');
    setPhase('greet');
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
          {phase === 'login' && user && (
            <LoginScreen
              key="login"
              mode={user}
              onSignIn={signIn}
              onBack={() => {
                setMode('neutral');
                setPhase('greet');
              }}
            />
          )}
          {phase === 'setpin' && user && <SetPinScreen key="setpin" mode={user} onSave={setFirstPin} />}
          {phase === 'journey' && user && (
            <motion.div key="journey" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <JourneyScreen mode={user} onDone={() => void finishJourney()} />
            </motion.div>
          )}
          {phase === 'app' && user && (
            <CoupleProvider key={`${user}-${userId ?? 'demo'}`} side={user} userId={userId}>
              <motion.div key="app" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {/* top bar */}
                <div className="flex items-center justify-between px-5 pt-[max(14px,env(safe-area-inset-top))]">
                  {isLive ? (
                    <button onClick={() => setAccount(true)} className="mm-glass rounded-full px-3 py-1.5 text-xs font-bold text-[var(--mm-soft)]">
                      ⚙︎ {theme.user}
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setMode(mode === 'her' ? 'him' : 'her');
                        setTab('today');
                      }}
                      className="mm-glass rounded-full px-3 py-1.5 text-xs font-bold text-[var(--mm-soft)]"
                      title="Demo only: peek at the other side"
                    >
                      {mode === 'her' ? '👀 Anurag’s side' : '👀 Neha’s side'}
                    </button>
                  )}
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
                    {tab === 'today' && <Today mode={user} rhythm={rhythm} onCheckIn={() => setCheckIn(true)} />}
                    {tab === 'focus' && <Focus mode={user} />}
                    {tab === 'together' && <Together mode={user} />}
                    {tab === 'momo' && <Comfort mode={user} rhythm={rhythm} setRhythm={setRhythm} />}
                  </motion.div>
                </AnimatePresence>

                <AccessPrompt mode={user} />
                <BottomNav tab={tab} setTab={setTab} />
                <CheckInSheet mode={user} open={checkIn} onOpenChange={setCheckIn} />
                <FeedbackSheet mode={user} open={review} onOpenChange={setReview} />
                {isLive && (
                  <AccountSheet mode={user} open={account} onOpenChange={setAccount} onChangePin={savePin} onSignOut={() => void signOut()} />
                )}
              </motion.div>
            </CoupleProvider>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
