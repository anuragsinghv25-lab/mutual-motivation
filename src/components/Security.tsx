'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { supabase } from '@/lib/supabase';

export interface SecurityEvent {
  id: number;
  kind: 'pin_set' | 'pin_changed' | 'pin_recovered' | 'pin_owner_reset' | 'reset_code_issued';
  created_at: string;
}

export const EVENT_LABEL: Record<SecurityEvent['kind'], string> = {
  pin_set: 'PIN set for the first time',
  pin_changed: 'PIN changed in the app',
  pin_recovered: 'PIN reset with your recovery code',
  pin_owner_reset: 'PIN reset with a one-time owner code',
  reset_code_issued: 'A one-time reset code was created for you',
};

const RISKY: SecurityEvent['kind'][] = ['reset_code_issued', 'pin_owner_reset', 'pin_recovered'];

export function fmt(iso: string) {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}

/** Your own PIN history (only you can read it). */
export function useSecurityEvents(userId: string | null) {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  useEffect(() => {
    if (!supabase || !userId) return;
    let alive = true;
    void supabase
      .from('security_events')
      .select('id, kind, created_at')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => alive && setEvents((data ?? []) as SecurityEvent[]));
    return () => {
      alive = false;
    };
  }, [userId]);
  return events;
}

/** Tells you once if anything unusual happened to your PIN. */
export function SecurityNotice({ events, userId }: { events: SecurityEvent[]; userId: string }) {
  const key = `mm-sec-ack-${userId}`;
  const [now] = useState(() => Date.now());
  const latest = events.find((e) => RISKY.includes(e.kind) && now - Date.parse(e.created_at) < 14 * 86_400_000);
  const [acked, setAcked] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(key) || 0);
    } catch {
      return 0;
    }
  });
  const show = latest && latest.id > acked;

  const ack = () => {
    if (!latest) return;
    setAcked(latest.id);
    try {
      localStorage.setItem(key, String(latest.id));
    } catch {}
  };

  return (
    <AnimatePresence>
      {show && latest && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="mx-5 mt-3 rounded-2xl border border-[var(--mm-line)] bg-[var(--mm-card)] p-3 text-sm shadow-[var(--mm-shadow)]"
        >
          <div className="font-bold">🔐 {EVENT_LABEL[latest.kind]}</div>
          <div className="mt-0.5 text-xs text-[var(--mm-soft)]">
            {fmt(latest.created_at)}. If that was you, all good. If not, change your PIN from ⚙︎ and talk to each other.
          </div>
          <button onClick={ack} className="mt-2 text-xs font-bold text-[var(--mm-primary-ink)]">
            Got it
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
