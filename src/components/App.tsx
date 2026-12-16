'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SoftAurora from './bits/SoftAurora';
import { LoadingScreen, GreetScreen, JourneyScreen, LoginScreen, SetupPinScreen, RecoveryCodeScreen, ForgotPinScreen, OwnerResetScreen } from './Intro';
import BottomNav, { type Tab } from './BottomNav';
import Today from './screens/Today';
import Focus from './screens/Focus';
import Together from './screens/Together';
import Comfort from './screens/Comfort';
import Goals from './screens/Goals';
import { GoalsProvider } from '@/lib/goals';
import { CheckInSheet, FeedbackSheet, AccountSheet } from './Sheets';
import { AccessPrompt } from './Access';
import { SecurityNotice, useSecurityEvents } from './Security';
import { THEMES, type Mode } from '@/lib/theme';
import type { Rhythm } from '@/lib/data';
import { useRhythm } from '@/lib/companion';
import { NudgeBanner } from './Companion';
import { NotifyPrompt } from './Notifications';
import Progress from './screens/Progress';
import GamesScreen from './screens/Games';
import { usePush } from '@/lib/push';
import { supabase, isLive, LOGIN_EMAIL } from '@/lib/supabase';
import { CoupleProvider, type Side } from '@/lib/store';

type Phase = 'loading' | 'greet' | 'login' | 'setup' | 'code' | 'forgot' | 'reset' | 'journey' | 'app';

/** Looks up the signed-in user's side and whether they've seen the intro. */
async function loadProfile(userId: string): Promise<{ side: Side; onboarded: boolean } | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('profiles').select('side, onboarded').eq('id', userId).maybeSingle();
  return data ? { side: data.side as Side, onboarded: data.onboarded } : null;
}

/** Calls our own server routes (they hold the Supabase service key, never the browser). */
async function authApi(path: string, body?: object): Promise<{ error?: string; pinSet?: boolean; recoveryCode?: string }> {
  try {
    const res = await fetch(`/api/auth/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    return await res.json();
  } catch {
    return { error: 'No connection. Try again?' };
  }
}

/** Sets the signed-in user's PIN (it's their Supabase password). */
async function savePin(pin: string): Promise<string | null> {
  if (!supabase) return 'Not connected';
  const { error } = await supabase.auth.updateUser({ password: pin });
  if (error) return /different/i.test(error.message) ? 'That’s your current PIN — pick a new one.' : 'Couldn’t save that PIN. Try another?';
  await supabase.rpc('log_pin_changed');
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
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [pendingPin, setPendingPin] = useState<string | null>(null);
  const securityEvents = useSecurityEvents(phase === 'app' ? userId : null);
  const liveRhythm = useRhythm(phase === 'app' ? userId : null);
  const shownRhythm: Rhythm = liveRhythm?.state ?? rhythm;
  const push = usePush(isLive && phase === 'app' && Boolean(userId));

  // Notification taps open a specific tab (?tab=together), also when the app is already open.
  useEffect(() => {
    const TABS: Tab[] = ['today', 'goals', 'focus', 'together', 'momo', 'progress', 'games'];
    const go = (url: string) => {
      const t = new URL(url, location.origin).searchParams.get('tab') as Tab | null;
      if (t && TABS.includes(t)) setTab(t);
    };
    const first = setTimeout(() => {
      go(location.href);
      if (location.search) history.replaceState(null, '', location.pathname);
    }, 0);
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'open' && typeof e.data.url === 'string') go(e.data.url);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => {
      clearTimeout(first);
      navigator.serviceWorker?.removeEventListener('message', onMsg);
    };
  }, []);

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
    setPhase(profile.onboarded ? 'app' : 'journey');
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

  const pick = async (m: Mode) => {
    setMode(m);
    if (!isLive || m === 'neutral') return setPhase('journey');
    const status = await authApi(`status?side=${m}`);
    setPhase(status.pinSet === false ? 'setup' : 'login');
  };

  const signIn = async (pin: string) => {
    if (!supabase || mode === 'neutral') return 'Not connected';
    const { data, error } = await supabase.auth.signInWithPassword({ email: LOGIN_EMAIL[mode], password: pin });
    if (error || !data.user) return 'Hmm, that’s not it. Try again?';
    return enter(data.user.id);
  };

  // First time: choose your own PIN → see your recovery code → you're in.
  const setupPin = async (pin: string) => {
    const res = await authApi('claim', { side: mode, pin });
    if (res.error || !res.recoveryCode) return res.error ?? 'Couldn’t save that PIN';
    setPendingPin(pin);
    setRecoveryCode(res.recoveryCode);
    setPhase('code');
    return null;
  };

  const recover = async (code: string, pin: string) => {
    const res = await authApi('recover', { side: mode, code, pin });
    if (res.error || !res.recoveryCode) return res.error ?? 'Couldn’t reset the PIN';
    setPendingPin(pin);
    setRecoveryCode(res.recoveryCode);
    setPhase('code');
    return null;
  };

  const ownerReset = async (token: string, pin: string) => {
    const res = await authApi('reset', { side: mode, token, pin });
    if (res.error || !res.recoveryCode) return res.error ?? 'Couldn’t reset the PIN';
    setPendingPin(pin);
    setRecoveryCode(res.recoveryCode);
    setPhase('code');
    return null;
  };

  const afterCode = async () => {
    const pin = pendingPin;
    setPendingPin(null);
    setRecoveryCode(null);
    const err = pin ? await signIn(pin) : 'missing';
    if (err) setPhase('login');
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
              onForgot={() => setPhase('forgot')}
              onBack={() => {
                setMode('neutral');
                setPhase('greet');
              }}
            />
          )}
          {phase === 'setup' && user && (
            <SetupPinScreen
              key="setup"
              mode={user}
              onSave={setupPin}
              onBack={() => {
                setMode('neutral');
                setPhase('greet');
              }}
            />
          )}
          {phase === 'code' && user && recoveryCode && (
            <RecoveryCodeScreen key="code" mode={user} code={recoveryCode} onDone={() => void afterCode()} />
          )}
          {phase === 'forgot' && user && (
            <ForgotPinScreen key="forgot" mode={user} onRecover={recover} onBack={() => setPhase('login')} onLostCode={() => setPhase('reset')} />
          )}
          {phase === 'reset' && user && <OwnerResetScreen key="reset" mode={user} onReset={ownerReset} onBack={() => setPhase('forgot')} />}
          {phase === 'journey' && user && (
            <motion.div key="journey" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <JourneyScreen mode={user} onDone={() => void finishJourney()} />
            </motion.div>
          )}
          {phase === 'app' && user && (
            <CoupleProvider key={`${user}-${userId ?? 'demo'}`} side={user} userId={userId}>
              <GoalsProvider key={`g-${user}-${userId ?? 'demo'}`} side={user} userId={userId}>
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

                {userId && <SecurityNotice events={securityEvents} userId={userId} />}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${tab}-${mode}`}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                    className="flex-1 px-5 pb-32 pt-3"
                  >
                    {tab === 'today' && isLive && (
                      <div className="mb-4">
                        <NotifyPrompt mode={user} push={push} />
                      </div>
                    )}
                    {tab === 'today' && <Today mode={user} rhythm={shownRhythm} userId={userId} onCheckIn={() => setCheckIn(true)} onOpenProgress={() => setTab('progress')} onOpenGames={() => setTab('games')} />}
                    {tab === 'goals' && <Goals mode={user} userId={userId} />}
                    {tab === 'focus' && <Focus mode={user} />}
                    {tab === 'games' && <GamesScreen mode={user} userId={userId} onBack={() => setTab('today')} />}
                    {tab === 'progress' && <Progress mode={user} userId={userId} onBack={() => setTab('today')} />}
                    {tab === 'together' && <Together mode={user} userId={userId} />}
                    {tab === 'momo' && <Comfort mode={user} rhythm={shownRhythm} setRhythm={setRhythm} userId={userId} reason={liveRhythm?.reason} />}
                  </motion.div>
                </AnimatePresence>

                <AccessPrompt mode={user} />
                {userId && <NudgeBanner mode={user} userId={userId} />}
                <BottomNav tab={tab} setTab={setTab} buddy={theme.companion} />
                <CheckInSheet mode={user} open={checkIn} onOpenChange={setCheckIn} />
                <FeedbackSheet mode={user} open={review} onOpenChange={setReview} />
                {isLive && (
                  <AccountSheet mode={user} userId={userId} push={push} events={securityEvents} open={account} onOpenChange={setAccount} onChangePin={savePin} onSignOut={() => void signOut()} />
                )}
              </motion.div>
              </GoalsProvider>
            </CoupleProvider>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
