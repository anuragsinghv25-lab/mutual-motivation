'use client';

import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { LockIcon, EyeIcon } from '@hugeicons/core-free-icons';
import Mascot from './Mascot';
import { useCouple } from '@/lib/store';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';
import { timeAgo } from '@/lib/supabase';

export function untilLabel(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const sameDay = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return `${sameDay ? 'today' : 'tomorrow'} ${time}`;
}

/** Pops up when the other person asks to see your progress. */
export function AccessPrompt({ mode }: { mode: Exclude<Mode, 'neutral'> }) {
  const { access, actions } = useCouple();
  const t = THEMES[mode];
  return (
    <AnimatePresence>
      {access.incoming && (
        <motion.div
          key="prompt"
          initial={{ opacity: 0, y: -30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ type: 'spring', stiffness: 300, damping: 26 }}
          className="fixed inset-x-0 top-0 z-50 mx-auto max-w-[440px] px-4 pt-[max(12px,env(safe-area-inset-top))]"
        >
          <div className="mm-card flex flex-col gap-3 p-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <Mascot mode={mode} mood="wave" size={56} float={false} />
              <div className="flex-1">
                <div className="font-extrabold leading-tight">{t.partner} wants to see your progress 👀</div>
                <div className="mt-0.5 text-xs text-[var(--mm-soft)]">Tasks, focus and check-ins for 24 hours. Private notes stay private.</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => void actions.respondAccess(access.incoming!.id, false)}
                className="h-11 flex-1 rounded-full bg-[var(--mm-primary-soft)] text-sm font-bold text-[var(--mm-primary-ink)]"
              >
                Not now
              </button>
              <button
                onClick={() => void actions.respondAccess(access.incoming!.id, true)}
                className="h-11 flex-[1.4] rounded-full bg-[var(--mm-primary)] text-sm font-bold text-white"
              >
                Allow for 24h
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Shown instead of the other person's progress until they allow it. */
export function LockedPartner({ mode, compact = false }: { mode: Exclude<Mode, 'neutral'>; compact?: boolean }) {
  const { access, actions } = useCouple();
  const t = THEMES[mode];
  return (
    <div className={`flex items-center gap-3 ${compact ? '' : 'py-1'}`}>
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white" style={{ background: partnerColor[mode] }}>
        <HugeiconsIcon icon={LockIcon} size={20} />
      </div>
      <div className="flex-1">
        <div className="font-extrabold">{t.partner}&apos;s day is private</div>
        <div className="text-xs font-semibold text-[var(--mm-soft)]">
          {access.myRequestPending ? `Asked · waiting for ${t.partner}` : 'Ask, and they decide'}
        </div>
      </div>
      {access.myRequestPending ? (
        <button onClick={() => void actions.cancelRequest()} className="text-xs font-bold text-[var(--mm-soft)] underline underline-offset-4">
          Cancel
        </button>
      ) : (
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={() => void actions.requestAccess()}
          className="rounded-full bg-[var(--mm-primary)] px-4 py-2 text-sm font-bold text-white"
        >
          Ask to see
        </motion.button>
      )}
    </div>
  );
}

/** "Visible until …" pill for the viewer. */
export function ViewingUntil({ mode }: { mode: Exclude<Mode, 'neutral'> }) {
  const { access } = useCouple();
  if (!access.canSeeUntil) return null;
  return (
    <span className="mm-chip inline-flex items-center gap-1">
      <HugeiconsIcon icon={EyeIcon} size={12} /> {THEMES[mode].partner} allowed · until {untilLabel(access.canSeeUntil)}
    </span>
  );
}

/** For the owner: who can see me, until when, whether they looked. */
export function SharingStatus({ mode }: { mode: Exclude<Mode, 'neutral'> }) {
  const { access, actions, seenByPartnerAt, cheersToday } = useCouple();
  const t = THEMES[mode];
  if (!access.sharingUntil && cheersToday === 0) return null;
  return (
    <div className="mt-4 flex flex-col gap-1 border-t border-[var(--mm-line)] pt-3 text-xs font-semibold text-[var(--mm-soft)]">
      {access.sharingUntil && (
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1">
            <HugeiconsIcon icon={EyeIcon} size={14} />
            {seenByPartnerAt ? `${t.partner} saw your day · ${timeAgo(seenByPartnerAt)}` : `${t.partner} can see your day`}
            {' · until '}
            {untilLabel(access.sharingUntil)}
          </span>
          <button onClick={() => void actions.revokeAccess()} className="shrink-0 underline underline-offset-4">
            Stop
          </button>
        </div>
      )}
      {cheersToday > 0 && <span>💗 {cheersToday} cheer{cheersToday > 1 ? 's' : ''} today</span>}
    </div>
  );
}
