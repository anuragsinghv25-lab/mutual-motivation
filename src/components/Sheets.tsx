'use client';

import { supabase } from '@/lib/supabase';
import type { Me } from '@/lib/account';

import { NotifySettingsPanel } from './Notifications';
import type { usePush } from '@/lib/push';

import { useState } from 'react';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { motion } from 'motion/react';
import SquishSwitch from './bits/SquishSwitch';
import { ChoosePin } from './Pin';
import { EVENT_LABEL, fmt, type SecurityEvent } from './Security';
import { THEMES, type Mode } from '@/lib/theme';
import { useCouple } from '@/lib/store';

const ENERGY = ['😴', '😕', '🙂', '😊', '🤩'];

/** Night check-in: energy tap + one line + optional private toggle. */
export function CheckInSheet({ mode, open, onOpenChange }: { mode: Exclude<Mode, 'neutral'>; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [energy, setEnergy] = useState<number | null>(null);
  const [line, setLine] = useState('');
  const [priv, setPriv] = useState(false);
  const [sent, setSent] = useState(false);
  const data = useCouple();

  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) setTimeout(() => setSent(false), 300);
  };

  return (
    <BottomSheet isOpen={open} onOpenChange={close} label="Night check-in" height="hug">
      <div className="mm-root flex flex-col gap-5 rounded-t-3xl px-1 pb-4" style={{ background: 'transparent' }}>
        {sent ? (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-8 text-center">
            <div className="text-5xl">🌙</div>
            <div className="mt-3 text-xl font-extrabold">Sleep well, {THEMES[mode].user}</div>
            <div className="mt-1 text-sm text-[var(--mm-soft)]">{priv ? 'Saved just for you.' : `${THEMES[mode].partner} will see it in the morning.`}</div>
          </motion.div>
        ) : (
          <>
            <div className="text-xl font-extrabold">How was today?</div>
            <div className="flex justify-between">
              {ENERGY.map((e, k) => (
                <motion.button
                  key={k}
                  whileTap={{ scale: 0.85 }}
                  onClick={() => setEnergy(k)}
                  className={`grid h-14 w-14 place-items-center rounded-2xl text-2xl transition-all ${
                    energy === k ? 'scale-110 bg-[var(--mm-primary)]' : 'bg-[var(--mm-primary-soft)]'
                  }`}
                >
                  {e}
                </motion.button>
              ))}
            </div>
            <input
              value={line}
              onChange={(e) => setLine(e.target.value)}
              placeholder="One thing I learned today…"
              className="h-12 rounded-2xl bg-[var(--mm-primary-soft)] px-4 text-[15px] outline-none placeholder:text-[var(--mm-soft)]"
            />
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--mm-soft)]">Just for me</span>
              <SquishSwitch checked={priv} onChange={setPriv} trackColor="var(--mm-line)" trackOnColor="var(--mm-primary)" thumbColor="#fff" thumbOnColor="#fff" ariaLabel="Private" width={50} height={30} />
            </div>
            <button
              onClick={() => {
                if (energy === null) return;
                void data.actions.saveCheckin({ energy, line: line.trim(), isPrivate: priv });
                setSent(true);
              }}
              className={`h-14 rounded-full text-lg font-bold text-white transition-opacity ${energy === null ? 'opacity-40' : ''} bg-[var(--mm-primary)]`}
            >
              Done for today
            </button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}

const FAVS = ['Momo & Mimi', 'Goals + AI plan', 'Find your why', 'Focus timer', 'Progress', 'Brain games', 'Questions', 'Letters', 'Notifications', 'Companion'];

/** Prototype review: she rates it and sends the answers on WhatsApp. */
export function FeedbackSheet({ mode, open, onOpenChange }: { mode: Exclude<Mode, 'neutral'>; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [feel, setFeel] = useState<number | null>(null);
  const [favs, setFavs] = useState<string[]>([]);
  const [change, setChange] = useState('');
  const [sent, setSent] = useState(false);

  const save = async () => {
    if (!supabase) return send();
    const { error } = await supabase.from('feedback').insert({ feeling: feel, liked: favs, message: change.trim().slice(0, 2000) || null, screen: 'review' });
    if (error) return send();
    setSent(true);
    setFeel(null);
    setFavs([]);
    setChange('');
  };

  const send = () => {
    const msg = [
      `Review of our app ✨ (${THEMES[mode].user})`,
      `Feeling: ${feel !== null ? ENERGY[feel] : '—'}`,
      `Loved: ${favs.join(', ') || '—'}`,
      `Change: ${change || '—'}`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <BottomSheet isOpen={open} onOpenChange={onOpenChange} label="Review" height="hug">
      <div className="mm-root flex flex-col gap-5 px-1 pb-4" style={{ background: 'transparent' }}>
        <div>
          <div className="text-xl font-extrabold">{sent ? 'Thank you! 💛' : 'How does it feel?'}</div>
          <div className="text-sm text-[var(--mm-soft)]">{sent ? 'Got it. Every note makes the app better.' : 'It’s a beta — be honest, bugs included!'}</div>
        </div>
        <div className="flex justify-between">
          {ENERGY.map((e, k) => (
            <motion.button
              key={k}
              whileTap={{ scale: 0.85 }}
              onClick={() => setFeel(k)}
              className={`grid h-14 w-14 place-items-center rounded-2xl text-2xl ${feel === k ? 'bg-[var(--mm-primary)]' : 'bg-[var(--mm-primary-soft)]'}`}
            >
              {e}
            </motion.button>
          ))}
        </div>
        <div>
          <div className="mb-2 text-sm font-bold">What did you like?</div>
          <div className="flex flex-wrap gap-2">
            {FAVS.map((f) => {
              const on = favs.includes(f);
              return (
                <button
                  key={f}
                  onClick={() => setFavs(on ? favs.filter((x) => x !== f) : [...favs, f])}
                  className={`rounded-full px-3 py-1.5 text-sm font-bold ${on ? 'bg-[var(--mm-primary)] text-white' : 'bg-[var(--mm-primary-soft)] text-[var(--mm-primary-ink)]'}`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>
        <textarea
          value={change}
          onChange={(e) => setChange(e.target.value)}
          rows={2}
          placeholder="What’s broken, confusing, or missing?"
          className="resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-4 py-3 text-[15px] outline-none placeholder:text-[var(--mm-soft)]"
        />
        <button onClick={() => void save()} disabled={feel === null && !change.trim() && favs.length === 0} className="h-14 rounded-full bg-[var(--mm-primary)] text-lg font-bold text-white disabled:opacity-40">
          Send feedback
        </button>
        <button onClick={send} className="text-sm font-bold text-[var(--mm-soft)] underline underline-offset-4">
          Or send it on WhatsApp
        </button>
      </div>
    </BottomSheet>
  );
}

/** You: change PIN, sign out. */
function FindByEmail({ me }: { me: Me }) {
  const [on, setOn] = useState(me.find_by_email);
  return (
    <label className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--mm-primary-soft)] px-4 py-3 text-sm">
      <span>
        <span className="block font-bold">Let people find me by email</span>
        <span className="block text-[11px] text-[var(--mm-soft)]">{me.email} · exact match only, never shown to anyone</span>
      </span>
      <input
        type="checkbox"
        checked={on}
        onChange={async (e) => {
          setOn(e.target.checked);
          await supabase?.from('profiles').update({ find_by_email: e.target.checked }).eq('id', me.id);
        }}
        className="h-5 w-5 accent-[var(--mm-primary)]"
      />
    </label>
  );
}

function DeleteAccount({ username, onBack, onDeleted }: { username: string; onBack: () => void; onDeleted: () => void }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ok = typed.trim().replace(/^@/, '').toLowerCase() === username.toLowerCase();
  return (
    <div className="flex flex-col gap-3">
      <div className="text-xl font-extrabold">Delete your account?</div>
      <p className="text-sm text-[var(--mm-soft)]">
        This removes your login and everything you added: goals, focus sessions, answers, letters, scores and your why. Your companion goes back to solo. It can’t be undone.
      </p>
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={`Type @${username} to confirm`}
        autoCapitalize="none"
        autoCorrect="off"
        className="h-12 rounded-2xl bg-[var(--mm-primary-soft)] px-4 text-sm font-semibold outline-none"
      />
      {err && <p className="text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
      <button
        disabled={!ok || busy}
        onClick={async () => {
          setBusy(true);
          const token = (await supabase?.auth.getSession())?.data.session?.access_token;
          const res = await fetch('/api/account/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ confirm: typed }),
          }).catch(() => null);
          const body = res ? await res.json().catch(() => ({})) : { error: 'No connection' };
          setBusy(false);
          if (!res?.ok) return setErr(body.error ?? 'Couldn’t delete. Try again?');
          onDeleted();
        }}
        className="h-12 rounded-full bg-red-600 text-sm font-bold text-white disabled:opacity-40"
      >
        {busy ? 'Deleting…' : 'Delete everything'}
      </button>
      <button onClick={onBack} className="text-sm font-bold text-[var(--mm-soft)]">
        Keep my account
      </button>
    </div>
  );
}

export function AccountSheet({
  mode,
  userId,
  me,
  push,
  events,
  open,
  onOpenChange,
  onChangePin,
  onSignOut,
}: {
  mode: Exclude<Mode, 'neutral'>;
  userId: string | null;
  me: Me | null;
  push: ReturnType<typeof usePush>;
  events: SecurityEvent[];
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onChangePin: (pin: string) => Promise<string | null>;
  onSignOut: () => void;
}) {
  const [view, setView] = useState<'menu' | 'pin' | 'done' | 'delete'>('menu');
  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) setTimeout(() => setView('menu'), 300);
  };

  return (
    <BottomSheet isOpen={open} onOpenChange={close} label="You" height="hug">
      <div className="mm-root flex max-h-[78vh] flex-col gap-3 overflow-y-auto px-1 pb-4" style={{ background: 'transparent' }}>
        {view === 'menu' && (
          <>
            <div>
              <div className="text-xl font-extrabold">{me?.display_name ?? THEMES[mode].user}</div>
              {me?.username && <div className="text-sm font-semibold text-[var(--mm-soft)]">@{me.username} · share this so friends can add you</div>}
            </div>
            {me?.email && <FindByEmail me={me} />}
            <button onClick={() => setView('pin')} className="h-14 rounded-2xl bg-[var(--mm-primary-soft)] text-left px-4 font-bold text-[var(--mm-primary-ink)]">
              🔑 Set or change my PIN
              <span className="block text-[11px] font-semibold text-[var(--mm-soft)]">Sign in with @{me?.username ?? 'username'} + PIN (handy on the Home Screen app)</span>
            </button>
            <button onClick={onSignOut} className="h-14 rounded-2xl bg-[var(--mm-primary-soft)] text-left px-4 font-bold text-[var(--mm-primary-ink)]">
              👋 Sign out
            </button>
            {userId && (
              <div className="mt-2">
                <NotifySettingsPanel mode={mode} userId={userId} push={push} />
              </div>
            )}
            <div className="mt-2 flex items-center justify-between text-xs font-bold text-[var(--mm-soft)]">
              <a href="/privacy" className="underline underline-offset-4">
                Privacy
              </a>
              {me?.username && (
                <button onClick={() => setView('delete')} className="underline underline-offset-4">
                  Delete my account
                </button>
              )}
            </div>
            {events.length > 0 && (
              <div className="mt-2">
                <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">PIN activity · only you see this</div>
                <ul className="flex flex-col gap-1 text-xs text-[var(--mm-soft)]">
                  {events.map((e) => (
                    <li key={e.id} className="flex justify-between gap-3">
                      <span>{EVENT_LABEL[e.kind]}</span>
                      <span className="shrink-0">{fmt(e.created_at)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        {view === 'pin' && (
          <ChoosePin
            title="Choose a new PIN"
            onSave={async (pin) => {
              const err = await onChangePin(pin);
              if (!err) setView('done');
              return err;
            }}
          />
        )}
        {view === 'delete' && me?.username && <DeleteAccount username={me.username} onBack={() => setView('menu')} onDeleted={onSignOut} />}
        {view === 'done' && (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-8 text-center">
            <div className="text-5xl">🔐</div>
            <div className="mt-3 text-xl font-extrabold">New PIN saved</div>
          </motion.div>
        )}
      </div>
    </BottomSheet>
  );
}
