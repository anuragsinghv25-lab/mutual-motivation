'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';

export const PIN_LENGTH = 6;

/** 6 dots + a big friendly number pad. Calls onComplete when all digits are in. */
export function PinPad({
  onComplete,
  disabled = false,
  shakeKey = 0,
}: {
  onComplete: (pin: string) => void;
  disabled?: boolean;
  /** change this number to shake the dots and clear them (e.g. on a wrong PIN) */
  shakeKey?: number;
}) {
  const [pin, setPin] = useState('');
  const [lastShake, setLastShake] = useState(shakeKey);
  if (shakeKey !== lastShake) {
    setLastShake(shakeKey);
    setPin('');
  }

  const press = (d: string) => {
    if (disabled || pin.length >= PIN_LENGTH) return;
    const next = pin + d;
    setPin(next);
    if (next.length === PIN_LENGTH) setTimeout(() => onComplete(next), 120);
  };
  const back = () => !disabled && setPin((p) => p.slice(0, -1));

  return (
    <div className="flex flex-col items-center">
      <motion.div
        key={shakeKey}
        animate={shakeKey ? { x: [0, -12, 12, -8, 8, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="flex gap-3"
        aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}
      >
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <motion.span
            key={i}
            animate={{ scale: i < pin.length ? 1.1 : 1 }}
            className="h-4 w-4 rounded-full border-2 border-[var(--mm-primary)]"
            style={{ background: i < pin.length ? 'var(--mm-primary)' : 'transparent' }}
          />
        ))}
      </motion.div>

      <div className="mt-7 grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <Key key={d} onClick={() => press(d)}>
            {d}
          </Key>
        ))}
        <span />
        <Key onClick={() => press('0')}>0</Key>
        <Key onClick={back} label="Delete">
          <HugeiconsIcon icon={Cancel01Icon} size={22} />
        </Key>
      </div>
    </div>
  );
}

function Key({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.88 }}
      onClick={onClick}
      aria-label={label}
      className="grid h-[68px] w-[68px] place-items-center rounded-full bg-[var(--mm-card)] text-2xl font-bold shadow-[var(--mm-shadow)] border border-[var(--mm-line)]"
    >
      {children}
    </motion.button>
  );
}

/** Two-step "choose a PIN → type it again". */
export function ChoosePin({ onSave, title = 'Choose your PIN' }: { onSave: (pin: string) => Promise<string | null>; title?: string }) {
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);

  const done = async (pin: string) => {
    if (!first) {
      setFirst(pin);
      setError(null);
      setShake((n) => n + 1); // clears the dots for the second entry
      return;
    }
    if (pin !== first) {
      setFirst(null);
      setError('Those didn’t match. Let’s try again.');
      setShake((n) => n + 1);
      return;
    }
    setBusy(true);
    let err: string | null;
    try {
      err = await onSave(pin);
    } catch {
      err = 'Something went wrong. Try again?';
    }
    setBusy(false);
    if (err) {
      setFirst(null);
      setError(err);
      setShake((n) => n + 1);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div className="text-center text-xl font-extrabold">{first ? 'Type it once more' : title}</div>
      <div className={`mt-1 min-h-5 max-w-[300px] text-center text-sm ${error ? 'font-bold text-[var(--mm-primary-ink)]' : 'text-[var(--mm-soft)]'}`}>
        {busy ? 'Saving…' : (error ?? (first ? 'Just to be sure' : '6 digits only you know'))}
      </div>
      <div className="mt-5">
        <PinPad onComplete={(p) => void done(p)} disabled={busy} shakeKey={shake} />
      </div>
    </div>
  );
}
