'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SoftAurora from './bits/SoftAurora';
import { LoadingScreen, GreetScreen, JourneyScreen, RecoveryCodeScreen } from './Intro';
import BottomNav, { type Tab } from './BottomNav';
import Today from './screens/Today';
import Focus from './screens/Focus';
import FocusRunner from './FocusRunner';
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
import { GettingStarted } from './GettingStarted';
import GamesScreen from './screens/Games';
import { usePush } from '@/lib/push';
import { SoloContext, ChooserContext } from '@/lib/solo';
import { supabase, isLive } from '@/lib/supabase';
import { WaitlistScreen, WelcomeScreen, UsernameLoginScreen, CreateAccountScreen, ProfileSetupScreen, ForgotScreen, AcceptInviteScreen, ChooseStartScreen, type ProfileDraft } from './Auth';
import { CompanionCard, IncomingPrompt, ChooseCompanionSheet } from './Companions';
import { authApi as accountApi, applySession, loadMe, pendingInvite, rememberInvite, forgetInvite, previewInvite, acceptInvite, useCompanions, applyNames, type Me } from '@/lib/account';
import { CoupleProvider, type Side } from '@/lib/store';

type Phase =
  | 'loading'
  | 'greet' // demo only
  | 'welcome'
  | 'login'
  | 'create'
  | 'waitlist'
  | 'forgot'
  | 'code'
  | 'profile'
  | 'invite'
  | 'journey'
  | 'start'
  | 'app';

/** Sets the signed-in user's PIN (it's their password). Works for Google accounts too. */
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
  const [me, setMe] = useState<Me | null>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [rhythm, setRhythm] = useState<Rhythm>('steady');
  const [checkIn, setCheckIn] = useState(false);
  const [review, setReview] = useState(false);
  const [account, setAccount] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [codeSide, setCodeSide] = useState<'her' | 'him'>('her');
  const [afterCodeSession, setAfterCodeSession] = useState<Parameters<typeof applySession>[0] | null>(null);
  const [forgotFor, setForgotFor] = useState('');
  const [invite, setInvite] = useState<{ token: string; name: string; username: string | null; side: 'her' | 'him' | null } | null>(null);
  const inApp = phase === 'app';
  const securityEvents = useSecurityEvents(inApp ? userId : null);
  const liveRhythm = useRhythm(inApp ? userId : null);
  const shownRhythm: Rhythm = liveRhythm?.state ?? rhythm;
  const push = usePush(isLive && inApp && Boolean(userId));
  const comp = useCompanions(isLive && inApp ? userId : null);
  const [chooseOpen, setChooseOpen] = useState(false);
  if (isLive && me) applyNames(me.display_name, comp.companion?.display_name ?? null);

  // Links: ?tab=… (from notifications) and ?invite=… (from /join/<token>)
  useEffect(() => {
    const TABS: Tab[] = ['today', 'goals', 'focus', 'together', 'momo', 'progress', 'games'];
    const go = (url: string) => {
      const t = new URL(url, location.origin).searchParams.get('tab') as Tab | null;
      if (t && TABS.includes(t)) setTab(t);
    };
    const first = setTimeout(() => {
      go(location.href);
      const params = new URLSearchParams(location.search);
      const inv = params.get('invite');
      if (inv) rememberInvite(inv);
      if (params.has('tab') || params.has('invite')) {
        params.delete('tab');
        params.delete('invite');
        const rest = params.toString();
        history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
      }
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

  /** Signed in → decide which screen comes next. */
  const enter = useCallback(async (uid: string) => {
    const profile = await loadMe(uid);
    if (!profile) return 'This account isn’t set up yet. Try again in a moment.';
    setUserId(uid);
    setMe(profile);
    if (!profile.username || !profile.side) {
      setMode('neutral');
      setPhase('profile');
      return null;
    }
    setMode(profile.side);
    const token = pendingInvite();
    if (token) {
      const p = await previewInvite(token);
      if (p && p.username !== profile.username) {
        setInvite({ token, ...p });
        setPhase('invite');
        return null;
      }
      forgetInvite();
    }
    setPhase(profile.onboarded ? 'app' : 'journey');
    return null;
  }, []);

  const toWelcome = useCallback(async () => {
    const token = pendingInvite();
    const p = token ? await previewInvite(token) : null;
    setInvite(p && token ? { token, ...p } : null);
    setMode('neutral');
    setPhase('welcome');
  }, []);

  const onLoaded = useCallback(async () => {
    if (!isLive) return setPhase('greet');
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        const err = await enter(data.session.user.id);
        if (!err) return;
      }
    }
    await toWelcome();
  }, [enter, toWelcome]);

  // demo only: pick a side and look around with sample data
  const pick = (m: Mode) => {
    setMode(m);
    setPhase('journey');
  };

  const finishSession = async (session: Parameters<typeof applySession>[0]) => {
    const e = await applySession(session);
    if (e) return e;
    const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
    return data.user ? enter(data.user.id) : 'Couldn’t open your account';
  };

  const signIn = async (username: string, pin: string) => {
    const r = await accountApi('login', { username, pin });
    if (r.error) return r.error;
    return finishSession(r.session ?? null);
  };

  const create = async (d: ProfileDraft & { pin: string }) => {
    const r = await accountApi('signup', d);
    if (r.error && /beta is full/i.test(r.error)) {
      setMode('neutral');
      setPhase('waitlist');
      return null;
    }
    if (r.error || !r.recoveryCode) return r.error ?? 'Couldn’t create your account';
    setCodeSide(d.side);
    setAfterCodeSession(r.session ?? null);
    setRecoveryCode(r.recoveryCode);
    setPhase('code');
    return null;
  };

  const recover = async (path: 'recover' | 'reset', username: string, code: string, pin: string) => {
    const r = await accountApi(path, path === 'recover' ? { username, code, pin } : { username, token: code, pin });
    if (r.error || !r.recoveryCode) return r.error ?? 'Couldn’t reset the PIN';
    setCodeSide(r.side ?? 'her');
    setAfterCodeSession(r.session ?? null);
    setRecoveryCode(r.recoveryCode);
    setPhase('code');
    return null;
  };

  const afterCode = async () => {
    const s = afterCodeSession;
    setAfterCodeSession(null);
    setRecoveryCode(null);
    const err = await finishSession(s);
    if (err) setPhase('login');
  };

  const saveProfile = async (d: ProfileDraft) => {
    if (!supabase || !userId) return 'Not connected';
    const { error } = await supabase.from('profiles').update({ display_name: d.name, username: d.username, side: d.side }).eq('id', userId);
    if (error) return /duplicate|unique/i.test(error.message) ? 'That @username was just taken — pick another' : 'Couldn’t save. Try again?';
    const err = await enter(userId);
    return err;
  };

  const finishJourney = async () => {
    if (!isLive || !supabase) return setPhase('app');
    const { data: partner } = await supabase.rpc('my_companion');
    if (partner) return startApp('together'); // joined through an invite
    setPhase('start');
  };

  const startApp = async (goTo: Tab) => {
    setTab(goTo);
    setPhase('app');
    if (supabase && userId) await supabase.from('profiles').update({ onboarded: true }).eq('id', userId);
  };

  const signOut = async () => {
    setAccount(false);
    await supabase?.auth.signOut();
    setUserId(null);
    setMe(null);
    setTab('today');
    await toWelcome();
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
          {phase === 'welcome' && (
            <WelcomeScreen
              key="welcome"
              invite={invite}
              onLogin={() => setPhase('login')}
              onCreate={async () => {
                const full = await fetch('/api/beta')
                  .then((r) => r.json())
                  .then((b) => Boolean(b.full))
                  .catch(() => false);
                setPhase(full ? 'waitlist' : 'create');
              }}
            />
          )}
          {phase === 'login' && (
            <UsernameLoginScreen
              key="login"
              onSignIn={signIn}
              onForgot={(u) => {
                setForgotFor(u);
                setPhase('forgot');
              }}
              onBack={() => void toWelcome()}
            />
          )}
          {phase === 'waitlist' && <WaitlistScreen key="waitlist" onBack={() => void toWelcome()} />}
          {phase === 'create' && <CreateAccountScreen key="create" onCreate={create} onSidePreview={setMode} onBack={() => void toWelcome()} />}
          {phase === 'forgot' && (
            <ForgotScreen
              key="forgot"
              initialUsername={forgotFor}
              onRecover={(u, c, p) => recover('recover', u, c, p)}
              onOwnerReset={(u, c, p) => recover('reset', u, c, p)}
              onBack={() => setPhase('login')}
            />
          )}
          {phase === 'code' && recoveryCode && <RecoveryCodeScreen key="code" mode={codeSide} code={recoveryCode} onDone={() => void afterCode()} />}
          {phase === 'profile' && me && <ProfileSetupScreen key="profile" initialName={me.display_name} onSave={saveProfile} onSidePreview={setMode} />}
          {phase === 'invite' && user && invite && (
            <AcceptInviteScreen
              key="invite"
              mode={user}
              from={invite}
              onAccept={async () => {
                const e = await acceptInvite(invite.token);
                if (e) return e;
                forgetInvite();
                setInvite(null);
                setTab('together');
                setPhase(me?.onboarded ? 'app' : 'journey');
                return null;
              }}
              onSkip={() => {
                forgetInvite();
                setInvite(null);
                setPhase(me?.onboarded ? 'app' : 'journey');
              }}
            />
          )}
          {phase === 'start' && user && (
            <ChooseStartScreen key="start" mode={user} name={me?.display_name ?? ''} onSolo={() => void startApp('today')} onInvite={() => void startApp('together')} />
          )}
          {phase === 'journey' && user && (
            <motion.div key="journey" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <JourneyScreen mode={user} onDone={() => void finishJourney()} />
            </motion.div>
          )}
          {phase === 'app' && user && (
            <SoloContext.Provider value={isLive && comp.ready && !comp.companion}>
            <ChooserContext.Provider value={{ open: () => setChooseOpen(true), waitingFor: comp.outgoing?.state === 'waiting' && comp.outgoing.kind === 'direct' ? comp.outgoing.target : null }}>
            <CoupleProvider key={`${user}-${userId ?? 'demo'}-${comp.companion?.id ?? 'solo'}`} side={user} userId={userId}>
              <GoalsProvider key={`g-${user}-${userId ?? 'demo'}-${comp.companion?.id ?? 'solo'}`} side={user} userId={userId}>
              <motion.div key="app" className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {/* top bar */}
                <div className="flex items-center justify-between px-5 pt-[max(14px,env(safe-area-inset-top))]">
                  {isLive ? (
                    <button onClick={() => setAccount(true)} className="mm-glass rounded-full px-3 py-1.5 text-xs font-bold text-[var(--mm-soft)]">
                      ⚙︎ {me?.display_name ?? theme.user}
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
                      👀 Other side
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
                    {tab === 'today' && (
                      <Today
                        mode={user} rhythm={shownRhythm} userId={userId} onCheckIn={() => setCheckIn(true)} onOpenProgress={() => setTab('progress')}
                        onOpenGames={() => setTab('games')}
                        gettingStarted={
                          isLive && userId
                            ? (p) => <GettingStarted mode={user} userId={userId} progress={p} pushOn={push.status === 'on'} onGo={setTab} onOpenAccount={() => setAccount(true)} />
                            : undefined
                        }
                      />
                    )}
                    {tab === 'goals' && <Goals mode={user} userId={userId} />}
                    {tab === 'focus' && <Focus mode={user} />}
                    {tab === 'games' && <GamesScreen mode={user} userId={userId} onBack={() => setTab('today')} />}
                    {tab === 'progress' && <Progress mode={user} userId={userId} onBack={() => setTab('today')} />}
                    {tab === 'together' && (
                      <Together
                        mode={user}
                        userId={userId}
                        solo={isLive && comp.ready && !comp.companion}
                        companionSlot={isLive ? <CompanionCard mode={user} myName={me?.display_name ?? ''} comp={comp} /> : undefined}
                      />
                    )}
                    {tab === 'momo' && <Comfort mode={user} rhythm={shownRhythm} setRhythm={setRhythm} userId={userId} reason={liveRhythm?.reason} />}
                  </motion.div>
                </AnimatePresence>

                <AccessPrompt mode={user} />
                {userId && <NudgeBanner mode={user} userId={userId} />}
                {isLive && userId && <IncomingPrompt mode={user} comp={comp} />}
                {isLive && <ChooseCompanionSheet myName={me?.display_name ?? ''} comp={comp} open={chooseOpen} onOpenChange={setChooseOpen} />}
                <FocusRunner tab={tab} onOpen={() => setTab('focus')} />
                <BottomNav tab={tab} setTab={setTab} buddy={theme.companion} />
                <CheckInSheet mode={user} open={checkIn} onOpenChange={setCheckIn} />
                <FeedbackSheet mode={user} open={review} onOpenChange={setReview} />
                {isLive && (
                  <AccountSheet mode={user} userId={userId} me={me} push={push} events={securityEvents} open={account} onOpenChange={setAccount} onChangePin={savePin} onSignOut={() => void signOut()} />
                )}
              </motion.div>
              </GoalsProvider>
            </CoupleProvider>
            </ChooserContext.Provider>
            </SoloContext.Provider>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
