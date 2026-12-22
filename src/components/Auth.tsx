'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import Mascot from './Mascot';
import BlurText from './bits/BlurText';
import { PinPad, ChoosePin } from './Pin';
import { cleanUsername, suggestUsername, usernameAvailable, usernameOk, type Side } from '@/lib/account';

/* ───────────────────────── shared bits ───────────────────────── */

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <motion.div className="flex flex-1 flex-col items-center justify-center px-6 py-8" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <div className="flex w-full max-w-[360px] flex-col items-center">{children}</div>
    </motion.div>
  );
}

function Big({ children, onClick, disabled, kind = 'primary' }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; kind?: 'primary' | 'light' | 'ghost' }) {
  const cls =
    kind === 'primary'
      ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]'
      : kind === 'light'
        ? 'border border-[var(--mm-line)] bg-white text-[#1f1f1f]'
        : 'text-[var(--mm-soft)] underline underline-offset-4';
  return (
    <motion.button whileTap={{ scale: 0.97 }} onClick={onClick} disabled={disabled} className={`flex h-14 w-full items-center justify-center gap-3 rounded-full text-[16px] font-bold disabled:opacity-40 ${cls}`}>
      {children}
    </motion.button>
  );
}

function Field(props: React.InputHTMLAttributes<HTMLInputElement> & { prefix?: string }) {
  const { prefix, ...rest } = props;
  return (
    <div className="flex h-14 w-full items-center rounded-2xl bg-[var(--mm-card)] px-4 shadow-[var(--mm-shadow)]">
      {prefix && <span className="mr-1 text-lg font-bold text-[var(--mm-soft)]">{prefix}</span>}
      <input {...rest} className="h-full flex-1 bg-transparent text-lg font-semibold outline-none placeholder:text-[var(--mm-soft)]" />
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/* ───────────────────────── welcome ───────────────────────── */

export function WelcomeScreen({
  invite,
  onGoogle,
  onLogin,
  onCreate,
}: {
  invite: { name: string; username: string | null } | null;
  onGoogle?: () => Promise<string | null>;
  onLogin: () => void;
  onCreate: () => void;
}) {
  return (
    <Screen>
      {invite && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-5 w-full rounded-3xl bg-[var(--mm-card)] px-5 py-4 text-center shadow-[var(--mm-shadow)]">
          <div className="text-2xl">🤝</div>
          <div className="mt-1 font-extrabold">
            {invite.name} {invite.username ? <span className="font-semibold text-[var(--mm-soft)]">@{invite.username}</span> : null} invited you
          </div>
          <div className="text-xs text-[var(--mm-soft)]">Sign up or sign in to become companions</div>
        </motion.div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mascots/high-five.webp" alt="Momo the fox and Mimi the bunny high-fiving" width={1100} height={744} className="w-full rounded-[28px] shadow-[0_24px_60px_-20px_rgba(120,70,160,0.45)]" draggable={false} />
      <BlurText text="Better, together." className="mt-6 justify-center text-[32px] font-extrabold tracking-tight" delay={100} trigger="load" />
      <p className="mt-1 text-center text-sm font-semibold text-[var(--mm-soft)]">Goals, focus and tiny daily wins — with a companion.</p>

      <div className="mt-7 flex w-full flex-col gap-3">
        <div className="relative">
          <Big kind="light" disabled onClick={() => undefined}>
            <GoogleG /> Continue with Google
          </Big>
          <span className="absolute -top-2 right-4 rounded-full bg-[var(--mm-primary)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">coming soon</span>
        </div>
        <Big onClick={onCreate}>Create account with @username</Big>
        <button onClick={onLogin} className="mt-1 text-sm font-bold text-[var(--mm-soft)]">
          I have an account · <span className="underline underline-offset-4">Sign in with @username</span>
        </button>
        <a href="/privacy" className="mt-2 text-center text-xs font-semibold text-[var(--mm-soft)] underline underline-offset-4">
          Beta · up to 30 people · Privacy
        </a>
      </div>
    </Screen>
  );
}

/* ───────────────────────── sign in with @username + PIN ───────────────────────── */

export function UsernameLoginScreen({
  onSignIn,
  onForgot,
  onBack,
}: {
  onSignIn: (username: string, pin: string) => Promise<string | null>;
  onForgot: (username: string) => void;
  onBack: () => void;
}) {
  const [username, setUsername] = useState('');
  const [step, setStep] = useState<'name' | 'pin'>('name');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const u = cleanUsername(username);

  /** Only go to the PIN step for an @username that really exists. */
  const checkName = async () => {
    if (!usernameOk(u) || busy) return;
    setBusy(true);
    setErr(null);
    const free = await usernameAvailable(u);
    setBusy(false);
    if (free) return setErr(`No account called @${u}. Check the spelling, or create one.`);
    setStep('pin');
  };

  return (
    <Screen>
      <Mascot mode="neutral" mood={err ? 'sleepy' : 'happy'} size={120} />
      {step === 'name' ? (
        <>
          <div className="mt-3 text-xl font-extrabold">Welcome back 👋</div>
          <div className="mt-5 w-full">
            <Field
              prefix="@"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setErr(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && void checkName()}
              placeholder="username"
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          <div className="mt-2 min-h-5 text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</div>
          <div className="mt-2 w-full">
            <Big onClick={() => void checkName()} disabled={!usernameOk(u) || busy}>
              {busy ? 'Checking…' : 'Next'}
            </Big>
          </div>
        </>
      ) : (
        <>
          <div className="mt-3 text-xl font-extrabold">Hi @{u}! Your PIN? 🤫</div>
          <div className="mt-1 h-5 text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{busy ? 'Checking…' : err}</div>
          <div className="mt-4">
            <PinPad
              disabled={busy}
              shakeKey={shake}
              onComplete={async (pin) => {
                setBusy(true);
                setErr(null);
                const e = await onSignIn(u, pin);
                setBusy(false);
                if (e) {
                  setErr(e);
                  setShake((n) => n + 1);
                }
              }}
            />
          </div>
          <div className="mt-5 flex gap-6">
            <button onClick={() => onForgot(u)} className="text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4">
              Forgot PIN?
            </button>
            <button
              onClick={() => {
                setErr(null);
                setStep('name');
              }}
              className="text-xs font-medium text-[var(--mm-soft)] underline underline-offset-4"
            >
              Not @{u}?
            </button>
          </div>
        </>
      )}
      <button onClick={onBack} className="mt-6 text-xs font-bold text-[var(--mm-soft)]">
        ← Back
      </button>
    </Screen>
  );
}

/* ───────────────────────── profile steps (name, @username, Mimi/Momo) ───────────────────────── */

export interface ProfileDraft {
  name: string;
  username: string;
  side: Side;
}

function SidePick({ value, onChange }: { value: Side | null; onChange: (s: Side) => void }) {
  const opts: { side: Side; name: string; title: string; blurb: string; bg: string; ink: string }[] = [
    { side: 'her', name: 'Mimi 🐰', title: 'The Dreamer', blurb: 'Soft pink, gentle and warm', bg: '#FFE4EF', ink: '#7A1E4B' },
    { side: 'him', name: 'Momo 🦊', title: 'The Explorer', blurb: 'Deep navy, calm and focused', bg: '#13224A', ink: '#E6EDFF' },
  ];
  return (
    <div className="grid w-full grid-cols-2 gap-3">
      {opts.map((o) => (
        <motion.button
          key={o.side}
          whileTap={{ scale: 0.96 }}
          onClick={() => onChange(o.side)}
          className="flex flex-col items-center rounded-3xl p-4 text-center"
          style={{ background: o.bg, color: o.ink, outline: value === o.side ? '3px solid var(--mm-primary)' : 'none', outlineOffset: 3 }}
        >
          <Mascot mode={o.side} mood="happy" size={86} />
          <div className="mt-2 text-lg font-extrabold">{o.name}</div>
          <div className="text-xs font-bold opacity-80">{o.title}</div>
          <div className="mt-1 text-[11px] opacity-75">{o.blurb}</div>
        </motion.button>
      ))}
    </div>
  );
}

function ProfileSteps({
  initialName,
  onDone,
  onSidePreview,
  finalLabel,
}: {
  initialName: string;
  onDone: (d: ProfileDraft) => void;
  onSidePreview?: (s: Side) => void;
  finalLabel: string;
}) {
  const [step, setStep] = useState<'name' | 'username' | 'side'>('name');
  const [name, setName] = useState(initialName === 'Friend' ? '' : initialName);
  const [username, setUsername] = useState('');
  const [free, setFree] = useState<boolean | null>(null);
  const [side, setSide] = useState<Side | null>(null);
  const u = cleanUsername(username);

  useEffect(() => {
    if (step !== 'username' || !usernameOk(u)) return;
    let alive = true;
    const t = setTimeout(async () => {
      const ok = await usernameAvailable(u);
      if (alive) setFree(ok);
    }, 350);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [u, step]);

  if (step === 'name') {
    return (
      <>
        <div className="text-center text-xl font-extrabold">What should we call you?</div>
        <div className="mt-5 w-full">
          <Field value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Your first name" autoFocus />
        </div>
        <div className="mt-4 w-full">
          <Big
            disabled={!name.trim()}
            onClick={() => {
              if (!username) setUsername(suggestUsername(name));
              setFree(null);
              setStep('username');
            }}
          >
            Next
          </Big>
        </div>
      </>
    );
  }
  if (step === 'username') {
    return (
      <>
        <div className="text-center text-xl font-extrabold">Pick your @username</div>
        <p className="mt-1 text-center text-sm text-[var(--mm-soft)]">Friends use it to add you as a companion. 3–20 letters, numbers, dots or _</p>
        <div className="mt-5 w-full">
          <Field
            prefix="@"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._@]/g, '').slice(0, 21));
              setFree(null);
            }}
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
        <div className="mt-2 h-5 text-sm font-semibold">
          {!usernameOk(u) ? (
            <span className="text-[var(--mm-soft)]">At least 3 characters</span>
          ) : free === null ? (
            <span className="text-[var(--mm-soft)]">Checking…</span>
          ) : free ? (
            <span className="text-emerald-500">@{u} is free ✓</span>
          ) : (
            <span className="text-[var(--mm-primary-ink)]">Taken — try another</span>
          )}
        </div>
        <div className="mt-3 w-full">
          <Big disabled={!free} onClick={() => setStep('side')}>
            Next
          </Big>
        </div>
        <button onClick={() => setStep('name')} className="mt-4 text-xs font-bold text-[var(--mm-soft)]">
          ← Back
        </button>
      </>
    );
  }
  return (
    <>
      <div className="text-center text-xl font-extrabold">Pick your side</div>
      <p className="mt-1 text-center text-sm text-[var(--mm-soft)]">Your mascot and colours.</p>
      <div className="mt-5 w-full">
        <SidePick
          value={side}
          onChange={(s) => {
            setSide(s);
            onSidePreview?.(s);
          }}
        />
      </div>
      <div className="mt-5 w-full">
        <Big disabled={!side} onClick={() => side && onDone({ name: name.trim(), username: u, side })}>
          {finalLabel}
        </Big>
      </div>
      <button onClick={() => setStep('username')} className="mt-4 text-xs font-bold text-[var(--mm-soft)]">
        ← Back
      </button>
    </>
  );
}

/** New account without Google: name → @username → side → PIN. */
export function CreateAccountScreen({
  onCreate,
  onSidePreview,
  onBack,
}: {
  onCreate: (d: ProfileDraft & { pin: string }) => Promise<string | null>;
  onSidePreview: (s: Side) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  return (
    <Screen>
      {!draft ? (
        <>
          <Mascot mode="neutral" mood="happy" size={100} />
          <div className="mt-3 w-full">
            <ProfileSteps initialName="" onDone={setDraft} onSidePreview={onSidePreview} finalLabel="Next: choose a PIN" />
          </div>
          <button onClick={onBack} className="mt-5 text-xs font-bold text-[var(--mm-soft)]">
            Cancel
          </button>
        </>
      ) : (
        <>
          <Mascot mode={draft.side} mood="cheer" size={110} />
          <div className="mt-2 text-center text-lg font-extrabold">Almost there, {draft.name}! 🎉</div>
          <p className="mt-1 max-w-[280px] text-center text-sm text-[var(--mm-soft)]">Pick a 6-digit PIN that only you know. You’ll sign in with @{draft.username} + this PIN.</p>
          <div className="mt-5">
            <ChoosePin onSave={(pin) => onCreate({ ...draft, pin })} title="Choose your PIN" />
          </div>
          <button onClick={() => setDraft(null)} className="mt-5 text-xs font-bold text-[var(--mm-soft)]">
            ← Back
          </button>
        </>
      )}
    </Screen>
  );
}

/** After Google sign-in, a new person still picks a name, @username and side. */
export function ProfileSetupScreen({
  initialName,
  onSave,
  onSidePreview,
}: {
  initialName: string;
  onSave: (d: ProfileDraft) => Promise<string | null>;
  onSidePreview: (s: Side) => void;
}) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <Mascot mode="neutral" mood="cheer" size={100} />
      <div className="mt-3 w-full">
        <ProfileSteps
          initialName={initialName}
          onSidePreview={onSidePreview}
          finalLabel={busy ? 'Saving…' : 'Let’s go'}
          onDone={async (d) => {
            setBusy(true);
            setErr(await onSave(d));
            setBusy(false);
          }}
        />
      </div>
      {err && <p className="mt-3 text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
    </Screen>
  );
}

/* ───────────────────────── forgot PIN ───────────────────────── */

export function ForgotScreen({
  initialUsername,
  onRecover,
  onOwnerReset,
  onBack,
}: {
  initialUsername: string;
  onRecover: (username: string, code: string, pin: string) => Promise<string | null>;
  onOwnerReset: (username: string, token: string, pin: string) => Promise<string | null>;
  onBack: () => void;
}) {
  const [username, setUsername] = useState(initialUsername);
  const [code, setCode] = useState('');
  const [owner, setOwner] = useState(false);
  const [ready, setReady] = useState(false);
  const u = cleanUsername(username);

  return (
    <Screen>
      <Mascot mode="neutral" mood="thinking" size={100} />
      <div className="mt-3 text-xl font-extrabold">{owner ? 'Reset code from the app owner' : 'Forgot your PIN?'}</div>
      <p className="mt-1 text-center text-sm text-[var(--mm-soft)]">
        {owner
          ? 'Ask the app owner for a one-time reset code (it works once, for 30 minutes). They never learn your new PIN.'
          : 'Use the recovery code you saved when you made your PIN. Signed up with Google? Just use “Continue with Google”.'}
      </p>
      {!ready ? (
        <>
          <div className="mt-5 flex w-full flex-col gap-3">
            <Field prefix="@" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <Field value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={owner ? 'XXXX-XXXX-XXXX-XXXX' : 'XXXX-XXXX-XXXX'} autoCapitalize="characters" />
          </div>
          <div className="mt-4 w-full">
            <Big disabled={!usernameOk(u) || code.replace(/[^A-Z0-9]/g, '').length < (owner ? 16 : 12)} onClick={() => setReady(true)}>
              Next: new PIN
            </Big>
          </div>
          <button onClick={() => setOwner((o) => !o)} className="mt-4 text-xs font-bold text-[var(--mm-soft)] underline underline-offset-4">
            {owner ? 'I have my recovery code' : 'Lost your recovery code too?'}
          </button>
        </>
      ) : (
        <div className="mt-5">
          <ChoosePin onSave={(pin) => (owner ? onOwnerReset(u, code, pin) : onRecover(u, code, pin))} title="Choose a new PIN" />
        </div>
      )}
      <button onClick={ready ? () => setReady(false) : onBack} className="mt-5 text-xs font-bold text-[var(--mm-soft)]">
        ← Back
      </button>
    </Screen>
  );
}

/* ───────────────────────── accept an invite link ───────────────────────── */

export function AcceptInviteScreen({
  mode,
  from,
  onAccept,
  onSkip,
}: {
  mode: Side;
  from: { name: string; username: string | null; side: Side | null };
  onAccept: () => Promise<string | null>;
  onSkip: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const theirs = from.side ?? (mode === 'her' ? 'him' : 'her');
  return (
    <Screen>
      <div className="flex items-end gap-2">
        <Mascot mode={theirs} mood="cheer" size={110} />
        <Mascot mode={mode} mood="happy" size={110} />
      </div>
      <div className="mt-4 text-center text-2xl font-extrabold leading-tight">
        {from.name} wants you as {from.side === 'him' ? 'his' : from.side === 'her' ? 'her' : 'their'} companion 🤝
      </div>
      {from.username && <div className="mt-1 text-sm font-semibold text-[var(--mm-soft)]">@{from.username}</div>}
      <p className="mt-3 text-center text-sm text-[var(--mm-soft)]">
        Companions can share progress for 24 hours at a time, answer questions together, send letters and cheers, and race each other in daily games. Private things stay private.
      </p>
      {err && <p className="mt-3 text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
      <div className="mt-6 flex w-full flex-col gap-3">
        <Big
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const e = await onAccept();
            setBusy(false);
            if (e) setErr(e);
          }}
        >
          {busy ? 'Connecting…' : 'Accept'}
        </Big>
        <Big kind="ghost" onClick={onSkip}>
          Not now
        </Big>
      </div>
    </Screen>
  );
}

/* ───────────────────────── first run: solo or invite ───────────────────────── */

export function ChooseStartScreen({ mode, name, onSolo, onInvite }: { mode: Side; name: string; onSolo: () => void; onInvite: () => void }) {
  const buddy = mode === 'her' ? 'Mimi' : 'Momo';
  return (
    <Screen>
      <Mascot mode={mode} mood="cheer" size={130} />
      <div className="mt-3 text-center text-2xl font-extrabold">You’re in, {name}! 🎉</div>
      <p className="mt-1 text-center text-sm text-[var(--mm-soft)]">How do you want to start?</p>
      <div className="mt-6 flex w-full flex-col gap-3">
        <motion.button whileTap={{ scale: 0.97 }} onClick={onInvite} className="mm-card flex items-center gap-3 p-4 text-left">
          <span className="text-3xl">🤝</span>
          <span className="flex-1">
            <span className="block font-extrabold">Invite a companion</span>
            <span className="block text-xs text-[var(--mm-soft)]">A WhatsApp link, or their email / @username</span>
          </span>
        </motion.button>
        <motion.button whileTap={{ scale: 0.97 }} onClick={onSolo} className="mm-card flex items-center gap-3 p-4 text-left">
          <span className="text-3xl">{mode === 'her' ? '🐰' : '🦊'}</span>
          <span className="flex-1">
            <span className="block font-extrabold">Start solo with {buddy}</span>
            <span className="block text-xs text-[var(--mm-soft)]">Invite someone any time from Together</span>
          </span>
        </motion.button>
      </div>
    </Screen>
  );
}

/* ───────────────────────── waitlist (beta full) ───────────────────────── */

export function WaitlistScreen({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const join = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, goal }) });
      const body = await res.json();
      if (!res.ok) setErr(body.error ?? 'Couldn’t save. Try again?');
      else setDone(true);
    } catch {
      setErr('No connection. Try again?');
    }
    setBusy(false);
  };

  return (
    <Screen>
      <Mascot mode="neutral" mood="sleepy" size={110} />
      <div className="mt-3 text-center text-2xl font-extrabold">The beta is full right now</div>
      <p className="mt-1 text-center text-sm text-[var(--mm-soft)]">We’re keeping it small (30 people) so it stays fast and personal. Save your spot and you’ll be first in when it opens.</p>
      <div className="mt-5 flex w-full flex-col gap-3">
        <Field value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder="Your name" autoFocus />
        <Field value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" type="email" autoCapitalize="none" autoCorrect="off" />
        <Field value={goal} onChange={(e) => setGoal(e.target.value.slice(0, 300))} placeholder="Your goal? e.g. switch jobs (optional)" />
        {err && <p className="text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
        <Big disabled={!name.trim() || busy} onClick={() => void join()}>
          {busy ? 'Saving…' : 'Join the waitlist'}
        </Big>
      </div>
      <button onClick={onBack} className="mt-5 text-xs font-bold text-[var(--mm-soft)]">
        ← Back
      </button>

      {done && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6">
          <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} className="mm-card w-full max-w-sm p-6 text-center">
            <div className="flex justify-center">
              <Mascot mode="neutral" mood="cheer" size={120} />
            </div>
            <div className="mt-3 text-2xl font-extrabold">You’re on the waitlist 💛</div>
            <p className="mt-2 text-sm text-[var(--mm-soft)]">
              Thanks, {name.trim().split(' ')[0]}! We’ll let you in as soon as a spot opens{email.trim() ? ' — keep an eye on your email' : ''}.
            </p>
            <button onClick={onBack} className="mt-5 h-12 w-full rounded-full bg-[var(--mm-ink)] text-sm font-bold text-[var(--mm-bg)]">
              Done
            </button>
          </motion.div>
        </motion.div>
      )}
    </Screen>
  );
}
