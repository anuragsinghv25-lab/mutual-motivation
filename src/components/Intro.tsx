'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkCircle02Icon,
  Timer02Icon,
  RefreshIcon,
  FavouriteIcon,
  Plant02Icon,
  Building03Icon,
  ArrowRight01Icon,
} from '@hugeicons/core-free-icons';
import Mascot from './Mascot';
import LatticeLoader from './bits/LatticeLoader';
import BlurText from './bits/BlurText';
import ShinyText from './bits/ShinyText';
import ClickSpark, { type ClickSparkHandle } from './bits/ClickSpark';
import { journeySlides } from '@/lib/data';
import { PinPad, ChoosePin } from './Pin';
import { THEMES, type Mode } from '@/lib/theme';

/* ---------------- Loading ---------------- */

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const [status, setStatus] = useState<'working' | 'done'>('working');
  useEffect(() => {
    const a = setTimeout(() => setStatus('done'), 2200);
    const b = setTimeout(onDone, 2900);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [onDone]);

  return (
    <motion.div
      className="flex flex-1 flex-col items-center justify-center gap-8"
      exit={{ opacity: 0, scale: 0.96 }}
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <div className="text-[13px] font-semibold uppercase tracking-[0.3em] text-[var(--mm-soft)]">together</div>
        <div className="mt-1 text-4xl font-extrabold tracking-tight">tiny steps</div>
      </motion.div>
      <LatticeLoader
        status={status}
        label="Warming up Momo…"
        doneLabel="Ready!"
        color="#F59E9E"
        doneColor="#86EFAC"
        shape="round"
        pattern="ripple"
        glow
      />
    </motion.div>
  );
}

/* ---------------- Greeting ---------------- */

export function GreetScreen({ onPick }: { onPick: (m: Mode) => void }) {
  const sparkRef = useRef<ClickSparkHandle>(null);
  const [picked, setPicked] = useState(false);

  const pick = (m: Mode) => {
    if (picked) return;
    setPicked(true);
    setTimeout(() => onPick(m), 650);
  };

  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6" exit={{ opacity: 0 }}>
      <ClickSpark
        ref={sparkRef}
        sparkColor={THEMES.her.spark}
        sparkCount={14}
        sparkRadius={70}
        sparkSize={14}
        shape="star"
        className="flex flex-col items-center"
      >
        {/* speech bubble */}
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.5, type: 'spring' }}
          className="mm-card relative mb-4 px-6 py-3 text-center"
        >
          <BlurText text="Hi! 👋" className="justify-center text-3xl font-extrabold" delay={120} trigger="load" />
          <div className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 bg-[var(--mm-card)]" />
        </motion.div>

        <button
          onClick={() => pick('her')}
          aria-label="Tap Momo to start as Neha"
          className="relative cursor-pointer rounded-full outline-none"
        >
          <span
            className="absolute inset-6 rounded-full bg-[var(--mm-primary)]"
            style={{ animation: 'mm-pulse-ring 1.8s ease-out infinite' }}
          />
          <Mascot mode="neutral" mood="wave" size={240} />
        </button>
      </ClickSpark>

      <motion.button
        onClick={() => pick('her')}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9 }}
        whileTap={{ scale: 0.95 }}
        className="mt-6 rounded-full bg-[var(--mm-ink)] px-8 py-4 text-lg font-bold text-white shadow-lg"
      >
        <ShinyText text="Click here, Neha ✨" color="#ffffff" shineColor="#FBCFE8" speed={2.4} />
      </motion.button>

      <button
        onClick={() => pick('him')}
        className="mt-6 text-xs font-medium text-[var(--mm-soft)] underline decoration-dotted underline-offset-4"
      >
        I&apos;m Anurag
      </button>
    </motion.div>
  );
}

/* ---------------- Journey (onboarding) ---------------- */

const slideIcons = {
  tasks: CheckmarkCircle02Icon,
  focus: Timer02Icon,
  restart: RefreshIcon,
  heart: FavouriteIcon,
  grow: Plant02Icon,
} as const;

export function JourneyScreen({ mode, onDone }: { mode: Mode; onDone: () => void }) {
  const [i, setI] = useState(0);
  const s = journeySlides[i];
  const last = i === journeySlides.length - 1;
  const icon = s.icon === 'grow' && mode === 'him' ? Building03Icon : slideIcons[s.icon as keyof typeof slideIcons];
  const moods = ['wave', 'focus', 'happy', 'hug', 'cheer'] as const;
  const name = THEMES[mode].user;

  return (
    <motion.div className="flex flex-1 flex-col px-6 pb-8 pt-6" exit={{ opacity: 0 }}>
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5">
          {journeySlides.map((_, k) => (
            <motion.span
              key={k}
              className="h-1.5 rounded-full"
              animate={{ width: k === i ? 22 : 8, background: k <= i ? 'var(--mm-primary)' : 'var(--mm-line)' }}
            />
          ))}
        </div>
        <button onClick={onDone} className="text-sm font-semibold text-[var(--mm-soft)]">
          Skip
        </button>
      </div>

      {i === 0 && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 text-sm font-semibold text-[var(--mm-primary-ink)]">
          Welcome, {name} {mode === 'her' ? '🌸' : '🚀'}
        </motion.p>
      )}

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="flex flex-col items-center"
          >
            <div className="relative">
              <Mascot mode={mode} mood={moods[i]} size={190} />
              <motion.div
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.25, type: 'spring' }}
                className="absolute -right-2 top-6 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--mm-primary)] text-white shadow-lg"
              >
                <HugeiconsIcon icon={icon} size={28} />
              </motion.div>
            </div>
            <h2 className="mt-8 text-[28px] font-extrabold leading-tight tracking-tight">{s.title}</h2>
            <p className="mt-3 max-w-[280px] text-[15px] leading-relaxed text-[var(--mm-soft)]">{s.body}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={() => (last ? onDone() : setI(i + 1))}
        className="flex h-14 items-center justify-center gap-2 rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white shadow-[var(--mm-shadow)]"
      >
        {last ? "Let's begin" : 'Next'}
        <HugeiconsIcon icon={ArrowRight01Icon} size={22} />
      </motion.button>
    </motion.div>
  );
}

/* ---------------- Login (live mode only) ---------------- */

export function LoginScreen({
  mode,
  onBack,
  onSignIn,
  onForgot,
}: {
  mode: Exclude<Mode, 'neutral'>;
  onBack: () => void;
  onSignIn: (pin: string) => Promise<string | null>;
  onForgot: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);

  const submit = async (pin: string) => {
    setBusy(true);
    setError(null);
    const err = await onSignIn(pin);
    setBusy(false);
    if (err) {
      setError(err);
      setShake((n) => n + 1);
    }
  };

  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6 py-6" exit={{ opacity: 0 }}>
      <Mascot mode={mode} mood={error ? 'sleepy' : 'happy'} size={130} />
      <div className="mt-3 text-center text-xl font-extrabold">Hi {THEMES[mode].user}! Your PIN? 🤫</div>
      <div className="mt-1 h-5 text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{busy ? 'Checking…' : error}</div>
      <div className="mt-5">
        <PinPad onComplete={(p) => void submit(p)} disabled={busy} shakeKey={shake} />
      </div>
      <div className="mt-6 flex gap-6">
        <button onClick={onForgot} className="text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4">
          Forgot PIN?
        </button>
        <button onClick={onBack} className="text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4">
          Not {THEMES[mode].user}?
        </button>
      </div>
    </motion.div>
  );
}

/* ---------------- First time: choose your own PIN ---------------- */

export function SetupPinScreen({
  mode,
  onBack,
  onSave,
}: {
  mode: Exclude<Mode, 'neutral'>;
  onBack: () => void;
  onSave: (pin: string) => Promise<string | null>;
}) {
  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6 py-6" exit={{ opacity: 0 }}>
      <Mascot mode={mode} mood="cheer" size={110} />
      <div className="mt-2 text-center text-lg font-extrabold">Welcome, {THEMES[mode].user}! 🎉</div>
      <p className="mt-1 max-w-[280px] text-center text-sm text-[var(--mm-soft)]">
        First time here. Pick a 6-digit PIN that only you know. Nobody else ever sees it.
      </p>
      <div className="mt-5">
        <ChoosePin onSave={onSave} title="Choose your PIN" />
      </div>
      <button onClick={onBack} className="mt-5 text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4">
        Not {THEMES[mode].user}?
      </button>
    </motion.div>
  );
}

/* ---------------- Your private recovery code ---------------- */

export function RecoveryCodeScreen({ mode, code, onDone }: { mode: Exclude<Mode, 'neutral'>; code: string; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {}
  };
  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6 py-6 text-center" exit={{ opacity: 0 }}>
      <Mascot mode={mode} mood="happy" size={110} />
      <div className="mt-3 text-xl font-extrabold">Your secret recovery code</div>
      <p className="mt-1 max-w-[300px] text-sm text-[var(--mm-soft)]">
        If you ever forget your PIN, this code lets you set a new one. Only you have it. Screenshot it or save it in your notes.
      </p>
      <div className="mm-card mt-5 px-6 py-5 font-mono text-2xl font-bold tracking-[0.15em] select-all">{code}</div>
      <button onClick={() => void copy()} className="mt-3 text-sm font-bold text-[var(--mm-primary-ink)]">
        {copied ? 'Copied ✓' : 'Copy code'}
      </button>
      <label className="mt-6 flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-5 w-5 accent-[var(--mm-primary)]" />
        I&apos;ve saved it somewhere safe
      </label>
      <motion.button
        whileTap={{ scale: 0.96 }}
        disabled={!saved}
        onClick={onDone}
        className="mt-5 h-14 w-full max-w-[320px] rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white disabled:opacity-40"
      >
        Continue
      </motion.button>
    </motion.div>
  );
}

/* ---------------- Forgot PIN ---------------- */

export function ForgotPinScreen({
  mode,
  onBack,
  onRecover,
  onLostCode,
}: {
  mode: Exclude<Mode, 'neutral'>;
  onBack: () => void;
  onRecover: (code: string, pin: string) => Promise<string | null>;
  onLostCode: () => void;
}) {
  const [code, setCode] = useState('');
  const [ready, setReady] = useState(false);
  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6 py-6" exit={{ opacity: 0 }}>
      <Mascot mode={mode} mood="hug" size={100} />
      {!ready ? (
        <div className="mt-4 flex w-full max-w-[320px] flex-col items-center text-center">
          <div className="text-xl font-extrabold">Forgot your PIN? No worries</div>
          <p className="mt-1 text-sm text-[var(--mm-soft)]">Type the recovery code you saved when you first set up.</p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            className="mt-5 h-14 w-full rounded-2xl bg-[var(--mm-primary-soft)] text-center font-mono text-xl tracking-[0.15em] outline-none placeholder:text-[var(--mm-soft)]"
          />
          <button
            disabled={code.replace(/[^A-Z0-9]/g, '').length < 12}
            onClick={() => setReady(true)}
            className="mt-4 h-12 w-full rounded-full bg-[var(--mm-primary)] font-bold text-white disabled:opacity-40"
          >
            Next
          </button>
          <button onClick={onLostCode} className="mt-4 text-sm font-semibold text-[var(--mm-primary-ink)]">
            Lost your recovery code too?
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <ChoosePin
            title="Choose a new PIN"
            onSave={async (pin) => {
              const err = await onRecover(code, pin);
              if (err) setReady(false);
              return err;
            }}
          />
        </div>
      )}
      <button onClick={onBack} className="mt-6 text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4">
        Back to login
      </button>
    </motion.div>
  );
}

/* ---------------- Last resort: owner-issued one-time reset code ---------------- */

export function OwnerResetScreen({
  mode,
  onBack,
  onReset,
}: {
  mode: Exclude<Mode, 'neutral'>;
  onBack: () => void;
  onReset: (token: string, pin: string) => Promise<string | null>;
}) {
  const [token, setToken] = useState('');
  const [ready, setReady] = useState(false);
  const clean = token.replace(/[^A-Z0-9]/g, '');
  const isOwner = mode === 'him';
  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6 py-6" exit={{ opacity: 0 }}>
      <Mascot mode={mode} mood="hug" size={90} />
      {!ready ? (
        <div className="mt-4 flex w-full max-w-[330px] flex-col items-center text-center">
          <div className="text-xl font-extrabold">One-time reset code</div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--mm-soft)]">
            {isOwner ? (
              <>In Supabase, open <b>SQL Editor</b> and run <code className="rounded bg-[var(--mm-primary-soft)] px-1">select public.issue_reset(&apos;him&apos;);</code> Then type the code here.</>
            ) : (
              <>Ask {THEMES[mode].partner} to create a reset code for you. It works <b>once</b>, for <b>30 minutes</b>. You choose your new PIN yourself, and nobody else ever sees it.</>
            )}
          </p>
          <input
            value={token}
            onChange={(e) => setToken(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            autoCapitalize="characters"
            autoComplete="off"
            className="mt-5 h-14 w-full rounded-2xl bg-[var(--mm-primary-soft)] text-center font-mono text-lg tracking-[0.12em] outline-none placeholder:text-[var(--mm-soft)]"
          />
          <button
            disabled={clean.length !== 16}
            onClick={() => setReady(true)}
            className="mt-4 h-12 w-full rounded-full bg-[var(--mm-primary)] font-bold text-white disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : (
        <div className="mt-4">
          <ChoosePin
            title="Choose a new PIN"
            onSave={async (pin) => {
              const err = await onReset(token, pin);
              if (err) setReady(false);
              return err;
            }}
          />
        </div>
      )}
      <button onClick={onBack} className="mt-6 text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4">
        Back
      </button>
    </motion.div>
  );
}
