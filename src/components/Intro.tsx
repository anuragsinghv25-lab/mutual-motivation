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
}: {
  mode: Exclude<Mode, 'neutral'>;
  onBack: () => void;
  onSignIn: (password: string) => Promise<string | null>;
}) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);

  const submit = async () => {
    if (!pw || busy) return;
    setBusy(true);
    setError(null);
    const err = await onSignIn(pw);
    setBusy(false);
    if (err) {
      setError(err);
      setShake((n) => n + 1);
    }
  };

  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6" exit={{ opacity: 0 }}>
      <Mascot mode={mode} mood={error ? 'sleepy' : 'happy'} size={180} />
      <motion.div
        key={shake}
        animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="mm-card mt-6 w-full max-w-[340px] p-5"
      >
        <div className="text-center text-xl font-extrabold">Psst… secret word? 🤫</div>
        <input
          type="password"
          autoFocus
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void submit()}
          placeholder="Password"
          className="mt-4 h-12 w-full rounded-2xl bg-[var(--mm-primary-soft)] px-4 text-center text-lg outline-none placeholder:text-[var(--mm-soft)]"
        />
        {error && <div className="mt-2 text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{error}</div>}
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => void submit()}
          disabled={busy}
          className="mt-4 h-12 w-full rounded-full bg-[var(--mm-primary)] font-bold text-white disabled:opacity-60"
        >
          {busy ? 'Checking…' : 'Let me in'}
        </motion.button>
      </motion.div>
      <button onClick={onBack} className="mt-5 text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4">
        Not {THEMES[mode].user}?
      </button>
    </motion.div>
  );
}
