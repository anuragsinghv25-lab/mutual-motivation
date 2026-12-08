'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { Mode } from '@/lib/theme';

export function Card({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 260, damping: 26 }}
      className={`mm-card p-5 ${className}`}
    >
      {children}
    </motion.section>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">{children}</div>;
}

export function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full font-extrabold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}
    >
      {name[0]}
    </div>
  );
}

/** The shared progress world: flowers for her, buildings for him. */
export function World({ mode, day, total }: { mode: Mode; day: number; total: number }) {
  const count = Math.max(1, Math.round((day / total) * 14));
  return (
    <svg viewBox="0 0 280 80" className="h-20 w-full" aria-hidden="true">
      <rect x="0" y="70" width="280" height="10" rx="5" fill="var(--mm-primary-soft)" />
      {Array.from({ length: 14 }).map((_, k) => {
        const x = 12 + k * 19;
        const grown = k < count;
        if (mode === 'him') {
          const h = 18 + ((k * 37) % 40);
          return (
            <motion.g key={k} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: k * 0.05 }} style={{ transformOrigin: `${x}px 70px` }}>
              <rect x={x - 7} y={70 - h} width="14" height={h} rx="2" fill={grown ? 'var(--mm-primary)' : 'var(--mm-line)'} opacity={grown ? 0.5 + (k % 3) * 0.2 : 1} />
              {grown && <rect x={x - 3} y={70 - h + 5} width="3" height="3" fill="#E0F2FE" opacity="0.9" />}
            </motion.g>
          );
        }
        const h = 22 + ((k * 23) % 26);
        return (
          <motion.g key={k} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: k * 0.05 }} style={{ transformOrigin: `${x}px 70px` }}>
            <path d={`M${x} 70 L${x} ${70 - h}`} stroke={grown ? '#86C99A' : 'var(--mm-line)'} strokeWidth="3" strokeLinecap="round" />
            {grown ? (
              <g transform={`translate(${x} ${70 - h})`}>
                {[0, 72, 144, 216, 288].map((r) => (
                  <ellipse key={r} cx="0" cy="-5" rx="4" ry="6" fill={k % 2 ? '#F9A8D4' : '#C4B5FD'} transform={`rotate(${r})`} />
                ))}
                <circle r="3" fill="#FDE68A" />
              </g>
            ) : (
              <circle cx={x} cy={70 - h} r="3" fill="var(--mm-line)" />
            )}
          </motion.g>
        );
      })}
    </svg>
  );
}
