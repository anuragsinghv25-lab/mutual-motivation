'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import SquishSwitch from './bits/SquishSwitch';
import { Card, Label } from './ui';
import { THEMES, type Mode } from '@/lib/theme';
import { usePush, useNotifySettings, type NotifySettings } from '@/lib/push';

type Side = Exclude<Mode, 'neutral'>;
type Push = ReturnType<typeof usePush>;

/** iPhone Share icon, drawn small so the steps are easy to follow. */
function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" className="inline -mt-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  );
}

export function InstallSteps() {
  return (
    <ol className="mt-3 flex flex-col gap-2 text-sm">
      <li className="flex gap-2"><b className="text-[var(--mm-primary-ink)]">1</b><span>Tap <ShareGlyph /> Share at the bottom of Safari</span></li>
      <li className="flex gap-2"><b className="text-[var(--mm-primary-ink)]">2</b><span>Choose <b>Add to Home Screen</b> → Add</span></li>
      <li className="flex gap-2"><b className="text-[var(--mm-primary-ink)]">3</b><span>Open <b>tiny steps</b> from your Home Screen, log in once, and turn notifications on</span></li>
    </ol>
  );
}

function BlockedSteps() {
  return (
    <p className="mt-2 text-sm leading-relaxed text-[var(--mm-soft)]">
      Notifications were blocked. Open iPhone <b>Settings → Notifications → tiny steps</b> and turn on <b>Allow Notifications</b>.
    </p>
  );
}

/** Shown on Today until notifications are on (or you hide it). */
export function NotifyPrompt({ mode, push }: { mode: Side; push: Push }) {
  const t = THEMES[mode];
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem('mm-hide-notify') === '1';
    } catch {
      return false;
    }
  });
  const show = !hidden && (push.status === 'install' || push.status === 'off' || push.status === 'blocked');
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem('mm-hide-notify', '1');
    } catch {}
  };

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
          <Card>
            <div className="flex items-start gap-3">
              <div className="text-3xl">🔔</div>
              <div className="flex-1">
                <div className="font-extrabold">
                  {push.status === 'install' ? 'Get notifications on your phone' : push.status === 'blocked' ? 'Notifications are blocked' : `Know when ${t.partner} reaches out`}
                </div>
                <div className="text-xs font-semibold text-[var(--mm-soft)]">Nudges, letters, new questions — nothing private on the lock screen</div>
              </div>
            </div>
            {push.status === 'install' && <InstallSteps />}
            {push.status === 'blocked' && <BlockedSteps />}
            {push.status === 'off' && (
              <button
                onClick={() => void push.enable()}
                disabled={push.busy}
                className="mt-4 w-full rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white disabled:opacity-60"
              >
                {push.busy ? 'Turning on…' : 'Turn on notifications'}
              </button>
            )}
            {push.message && <p className="mt-2 text-xs font-semibold text-[var(--mm-primary-ink)]">{push.message}</p>}
            <button onClick={hide} className="mt-3 w-full text-center text-xs font-bold text-[var(--mm-soft)]">
              Not now
            </button>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const ROWS: { key: keyof NotifySettings; label: string; hint: (p: string) => string }[] = [
  { key: 'nudges', label: '💭 Thinking of you', hint: (p) => `When ${p} sends one` },
  { key: 'sharing', label: '🤝 Share progress', hint: (p) => `When ${p} offers, or sharing starts` },
  { key: 'questions', label: '💬 Questions', hint: (p) => `New question, or ${p} answered` },
  { key: 'letters', label: '💌 Letters', hint: () => 'New letter, or yours was opened' },
  { key: 'games', label: '🧩 Brain games', hint: (p) => `When ${p} plays today’s puzzle or sprint` },
  { key: 'daily', label: '🌱 Motivation nudges', hint: () => '~8 pm & 10 pm only if today is empty, plus a Sunday recap' },
  { key: 'quiet', label: '🌙 Quiet at night', hint: () => 'Nothing from 11 pm to 7 am' },
];

/** Full controls, inside "You" (tap your name). */
export function NotifySettingsPanel({ mode, userId, push }: { mode: Side; userId: string; push: Push }) {
  const t = THEMES[mode];
  const { settings, set } = useNotifySettings(userId);
  const on = push.status === 'on';
  const switchColors = { trackColor: 'var(--mm-line)', trackOnColor: 'var(--mm-primary)', thumbColor: '#fff' };

  return (
    <div className="flex flex-col gap-3">
      <Label>Notifications</Label>
      <div className="rounded-2xl bg-[var(--mm-primary-soft)] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-bold">On this phone</div>
            <div className="text-xs text-[var(--mm-soft)]">
              {{
                checking: 'Checking…',
                unsupported: 'This browser can’t show notifications',
                install: 'Add to Home Screen first',
                off: 'Off',
                on: 'On',
                blocked: 'Blocked in iPhone Settings',
                'not-ready': 'Log in first',
              }[push.status]}
            </div>
          </div>
          {(push.status === 'on' || push.status === 'off') && (
            <SquishSwitch checked={on} disabled={push.busy} onChange={(v) => void (v ? push.enable() : push.disable())} {...switchColors} />
          )}
        </div>
        {push.status === 'install' && <InstallSteps />}
        {push.status === 'blocked' && <BlockedSteps />}
        {on && (
          <button onClick={() => void push.test()} className="mt-3 text-xs font-bold text-[var(--mm-primary-ink)] underline underline-offset-4">
            Send me a test
          </button>
        )}
        {push.message && <p className="mt-2 text-xs font-semibold text-[var(--mm-primary-ink)]">{push.message}</p>}
      </div>

      <div className="flex flex-col gap-1">
        {ROWS.map((r) => (
          <div key={r.key} className="flex items-center justify-between gap-3 py-1.5">
            <div>
              <div className="text-sm font-bold">{r.label}</div>
              <div className="text-[11px] text-[var(--mm-soft)]">{r.hint(t.partner)}</div>
            </div>
            <SquishSwitch checked={settings[r.key]} onChange={(v) => void set(r.key, v)} {...switchColors} />
          </div>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--mm-soft)]">
        Lock-screen messages never show answers, letters or feelings — just that something is waiting.
      </p>
    </div>
  );
}
