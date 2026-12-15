'use client';

import { motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Home01Icon, Timer02Icon, UserLove01Icon, SparklesIcon, Target02Icon } from '@hugeicons/core-free-icons';

export type Tab = 'today' | 'goals' | 'focus' | 'together' | 'momo' | 'progress' | 'games';

const TABS: { key: Tab; icon: typeof Home01Icon; label: string }[] = [
  { key: 'today', icon: Home01Icon, label: 'Today' },
  { key: 'goals', icon: Target02Icon, label: 'Goals' },
  { key: 'focus', icon: Timer02Icon, label: 'Focus' },
  { key: 'together', icon: UserLove01Icon, label: 'Together' },
  { key: 'momo', icon: SparklesIcon, label: 'Momo' },
];

export default function BottomNav({ tab, setTab, buddy = 'Momo' }: { tab: Tab; setTab: (t: Tab) => void; buddy?: string }) {
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center pb-[max(14px,env(safe-area-inset-bottom))]">
      <div className="mm-glass pointer-events-auto flex gap-1 rounded-full p-1.5 shadow-[var(--mm-shadow)]">
        {TABS.map((raw) => {
          const t = raw.key === 'momo' ? { ...raw, label: buddy } : raw;
          const active = t.key === tab;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-label={t.label}
              aria-current={active ? 'page' : undefined}
              className="relative flex h-12 items-center gap-2 rounded-full px-3.5 text-sm font-bold"
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 rounded-full bg-[var(--mm-primary)]"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                />
              )}
              <span className={`relative z-10 flex items-center gap-2 ${active ? 'text-white' : 'text-[var(--mm-soft)]'}`}>
                <HugeiconsIcon icon={t.icon} size={22} />
                {active && (
                  <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} className="overflow-hidden whitespace-nowrap">
                    {t.label}
                  </motion.span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
