'use client';

// The running focus timer, kept outside any screen so it survives switching
// tabs and reloading the app. Stored in localStorage; the server keeps its own
// copy (focus_timers) so the phone is notified even if the app is closed.
import { useSyncExternalStore } from 'react';

export interface FocusTimer {
  endsAt: number;
  len: number; // planned minutes
  together: boolean;
}

const KEY = 'tiny-steps-focus-timer';
const listeners = new Set<() => void>();
let cache: FocusTimer | null | undefined;

function read(): FocusTimer | null {
  if (cache !== undefined) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    cache = v && typeof v.endsAt === 'number' && typeof v.len === 'number' ? { endsAt: v.endsAt, len: v.len, together: !!v.together } : null;
  } catch {
    cache = null;
  }
  return cache;
}

export function getFocusTimer() {
  return typeof window === 'undefined' ? null : read();
}

export function setFocusTimer(t: FocusTimer | null) {
  cache = t;
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = undefined;
      l();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
}

export function useFocusTimer() {
  return useSyncExternalStore(subscribe, getFocusTimer, () => null);
}
