'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export type PushStatus = 'checking' | 'unsupported' | 'install' | 'off' | 'on' | 'blocked' | 'not-ready';

export const isIOS = () =>
  typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function token() {
  return (await supabase?.auth.getSession())?.data.session?.access_token ?? null;
}

async function post(path: string, body: object) {
  const t = await token();
  if (!t) return null;
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify(body) });
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Tell the server something happened, so it can notify the other person. Fire and forget. */
export function pushEvent(kind: 'nudge' | 'letter_new' | 'letter_opened' | 'share' | 'answer' | 'game' | 'cheer' | 'companion_request' | 'companion_accepted' | 'companion_ended', id?: string) {
  if (!supabase) return;
  void post('/api/push/event', { kind, id });
}

let registration: Promise<ServiceWorkerRegistration | null> | null = null;
export function registerSW() {
  if (!supported()) return Promise.resolve(null);
  registration ??= navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => null);
  return registration;
}

function keyBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const deviceName = () => {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || isIOS()) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'Browser';
};

export function usePush(live: boolean) {
  const [status, setStatus] = useState<PushStatus>('checking');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const check = useCallback(async () => {
    if (!live) return setStatus('not-ready');
    if (!supported()) return setStatus(isIOS() && !isStandalone() ? 'install' : 'unsupported');
    if (isIOS() && !isStandalone()) return setStatus('install');
    if (Notification.permission === 'denied') return setStatus('blocked');
    const reg = await registerSW();
    const sub = await reg?.pushManager.getSubscription();
    setStatus(sub && Notification.permission === 'granted' ? 'on' : 'off');
    // keep the server copy fresh (e.g. after logging in on a shared device)
    if (sub && Notification.permission === 'granted') void post('/api/push/subscribe', { subscription: sub.toJSON(), device: deviceName() });
  }, [live]);

  useEffect(() => {
    const t = setTimeout(() => void check(), 0);
    return () => clearTimeout(t);
  }, [check]);

  /** Must be called straight from a tap — iPhone only asks for permission after a tap. */
  const enable = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus(permission === 'denied' ? 'blocked' : 'off');
        return;
      }
      const res = await fetch('/api/push/key');
      const { key } = (await res.json()) as { key: string | null };
      if (!key) {
        setMessage('Notifications aren’t set up on the server yet.');
        return;
      }
      const reg = await registerSW();
      if (!reg) throw new Error('no service worker');
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
      const r = await post('/api/push/subscribe', { subscription: sub.toJSON(), device: deviceName() });
      if (!r || r.error) {
        setMessage(String(r?.error ?? 'Couldn’t save. Try again?'));
        return;
      }
      setStatus('on');
      await post('/api/push/test', {});
    } catch (e) {
      console.error(e);
      setMessage('Something went wrong. Close the app fully and try again.');
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    const reg = await registerSW();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await post('/api/push/unsubscribe', { endpoint: sub.endpoint });
      await sub.unsubscribe().catch(() => null);
    }
    setStatus('off');
    setBusy(false);
  };

  const test = async () => {
    setMessage(null);
    const r = await post('/api/push/test', {});
    setMessage(r && Number(r.sent) > 0 ? 'Sent! It should pop up in a few seconds.' : String(r?.error ?? 'No device got it — try turning notifications off and on.'));
  };

  return { status, busy, message, enable, disable, test };
}

export interface NotifySettings {
  nudges: boolean;
  sharing: boolean;
  questions: boolean;
  letters: boolean;
  daily: boolean;
  games: boolean;
  quiet: boolean;
}
const DEFAULTS: NotifySettings = { nudges: true, sharing: true, questions: true, letters: true, daily: true, games: true, quiet: true };

export function useNotifySettings(userId: string | null) {
  const [settings, setSettings] = useState<NotifySettings>(DEFAULTS);
  useEffect(() => {
    if (!supabase || !userId) return;
    let alive = true;
    void supabase
      .from('notify_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data) setSettings({ ...DEFAULTS, ...data });
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const set = async (key: keyof NotifySettings, value: boolean) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    if (supabase && userId) await supabase.from('notify_settings').upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  };
  return { settings, set };
}
