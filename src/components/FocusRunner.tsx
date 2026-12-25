'use client';

// Always mounted inside the app: finishes the focus timer on whatever tab you
// are on, shows a small "still focusing" pill away from the Focus tab, and
// celebrates when it ends.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useCouple } from '@/lib/store';
import { useFocusTimer, setFocusTimer, getFocusTimer } from '@/lib/focusTimer';

async function localNotify(title: string, body: string) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/badge.png', tag: 'focus_done', data: { url: '/?tab=focus' } });
    else new Notification(title, { body, icon: '/icons/icon-192.png' });
  } catch {}
}

export default function FocusRunner({ tab, onOpen }: { tab: string; onOpen: () => void }) {
  const timer = useFocusTimer();
  const { actions } = useCouple();
  const actionsRef = useRef(actions);
  useEffect(() => {
    actionsRef.current = actions;
  });
  const [now, setNow] = useState(() => Date.now());
  const [done, setDone] = useState<number | null>(null);

  // Back after a reload: tell the companion we're still focusing.
  const announced = useRef(false);
  useEffect(() => {
    if (announced.current || !getFocusTimer()) return;
    announced.current = true;
    const id = setTimeout(() => actionsRef.current.setStudying(true), 1500);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!timer) return;
    const finish = () => {
      const t = getFocusTimer();
      if (!t || Date.now() < t.endsAt) return;
      setFocusTimer(null);
      actionsRef.current.setStudying(false);
      void actionsRef.current.finishFocus(t.len, t.together);
      setDone(t.len);
      if (document.visibilityState === 'hidden') void localNotify(`⏰ ${t.len} min focus done!`, 'Nice work 🎉 Take a short break — you earned it.');
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {}
    };
    const tick = () => {
      setNow(Date.now());
      finish();
    };
    tick();
    const id = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [timer]);

  useEffect(() => {
    if (done === null) return;
    const id = setTimeout(() => setDone(null), 6000);
    return () => clearTimeout(id);
  }, [done]);

  const left = timer ? Math.max(0, Math.round((timer.endsAt - now) / 1000)) : 0;
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <AnimatePresence>
      {timer && tab !== 'focus' && (
        <motion.button
          key="pill"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          onClick={onOpen}
          className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[var(--mm-ink)] px-4 py-2 text-sm font-bold text-[var(--mm-bg)] shadow-lg"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Focusing · <span className="tabular-nums">{mm}:{ss}</span>
        </motion.button>
      )}
      {done !== null && (
        <motion.div
          key="done"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          onClick={() => setDone(null)}
          className="fixed inset-x-6 top-16 z-50 rounded-3xl bg-[var(--mm-card,white)] p-5 text-center shadow-2xl"
        >
          <div className="text-4xl">🎉</div>
          <div className="mt-1 text-lg font-extrabold">{done} min focus done!</div>
          <div className="text-sm font-semibold text-[var(--mm-soft)]">Nice work — take a short break.</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
