'use client';

import { motion } from 'motion/react';
import { THEMES, type Mode } from '@/lib/theme';

export type MascotMood = 'happy' | 'wave' | 'sleepy' | 'hug' | 'cheer' | 'focus';

interface MascotProps {
  mode: Mode;
  mood?: MascotMood;
  size?: number;
  float?: boolean;
  className?: string;
}

/** Momo — the app's original mascot. A soft round blob with a sprout that
 *  turns into a flower on Neha's side and a little star on Anurag's. */
export default function Mascot({ mode, mood = 'happy', size = 160, float = true, className = '' }: MascotProps) {
  const t = THEMES[mode].mascot;
  const gid = `momo-${mode}`;
  const closed = mood === 'sleepy' || mood === 'hug';
  const armsUp = mood === 'cheer';

  return (
    <motion.div
      className={className}
      style={{ width: size, height: size, animation: float ? 'mm-float 3.6s ease-in-out infinite' : undefined }}
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 14 }}
    >
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
        <defs>
          <radialGradient id={`${gid}-body`} cx="38%" cy="32%" r="75%">
            <motion.stop offset="0%" animate={{ stopColor: t.body[0] }} transition={{ duration: 0.8 }} />
            <motion.stop offset="100%" animate={{ stopColor: t.body[1] }} transition={{ duration: 0.8 }} />
          </radialGradient>
        </defs>

        {/* shadow */}
        <ellipse cx="100" cy="186" rx="46" ry="7" fill="rgba(0,0,0,0.08)" />

        {/* sprout / flower / star */}
        <g style={{ transformOrigin: '100px 52px', animation: 'mm-sway 3s ease-in-out infinite' }}>
          <path d="M100 52 C100 40 101 32 104 24" stroke={t.sprout} strokeWidth="4" fill="none" strokeLinecap="round" />
          {mode === 'her' && (
            <g transform="translate(104 20)">
              {[0, 72, 144, 216, 288].map((r) => (
                <ellipse key={r} cx="0" cy="-8" rx="6" ry="9" fill="#F9A8D4" transform={`rotate(${r})`} />
              ))}
              <circle r="5" fill="#FDE68A" />
            </g>
          )}
          {mode === 'him' && (
            <path
              transform="translate(104 18)"
              d="M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z"
              fill="#22D3EE"
            />
          )}
          {mode === 'neutral' && (
            <>
              <ellipse cx="112" cy="24" rx="10" ry="6" fill={t.sprout} transform="rotate(-25 112 24)" />
              <ellipse cx="94" cy="30" rx="8" ry="5" fill={t.sprout} transform="rotate(30 94 30)" />
            </>
          )}
        </g>

        {/* left arm */}
        <motion.g
          style={{ transformOrigin: '52px 120px' }}
          animate={{ rotate: armsUp ? -60 : mood === 'hug' ? 40 : 0 }}
        >
          <ellipse cx="40" cy="122" rx="14" ry="10" fill={t.body[1]} />
        </motion.g>

        {/* body */}
        <motion.path
          d="M100 48 C150 48 172 86 170 124 C168 160 140 182 100 182 C60 182 32 160 30 124 C28 86 50 48 100 48 Z"
          fill={`url(#${gid}-body)`}
          whileTap={{ scale: 0.94 }}
        />
        {/* belly shine */}
        <ellipse cx="78" cy="82" rx="16" ry="9" fill="white" opacity="0.45" transform="rotate(-25 78 82)" />

        {/* right arm (waves) */}
        <g
          style={{
            transformOrigin: '150px 118px',
            animation: mood === 'wave' ? 'mm-wave 1.2s ease-in-out infinite' : undefined,
            transform: armsUp ? 'rotate(60deg)' : mood === 'hug' ? 'rotate(-40deg)' : undefined,
            transition: 'transform 0.4s',
          }}
        >
          <ellipse cx="164" cy={mood === 'wave' ? 104 : 122} rx="14" ry="10" fill={t.body[1]} />
        </g>

        {/* eyes */}
        {closed ? (
          <g stroke={t.ink} strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M70 112 Q78 118 86 112" />
            <path d="M114 112 Q122 118 130 112" />
          </g>
        ) : mood === 'focus' ? (
          <g fill={t.ink}>
            <rect x="70" y="108" width="16" height="6" rx="3" />
            <rect x="114" y="108" width="16" height="6" rx="3" />
          </g>
        ) : (
          <g style={{ transformOrigin: '100px 110px', animation: 'mm-blink 4.5s infinite' }}>
            <ellipse cx="78" cy="110" rx="8" ry="10" fill={t.ink} />
            <ellipse cx="122" cy="110" rx="8" ry="10" fill={t.ink} />
            <circle cx="81" cy="106" r="3" fill="white" />
            <circle cx="125" cy="106" r="3" fill="white" />
          </g>
        )}

        {/* cheeks */}
        <ellipse cx="62" cy="130" rx="10" ry="6" fill={t.cheek} opacity="0.55" />
        <ellipse cx="138" cy="130" rx="10" ry="6" fill={t.cheek} opacity="0.55" />

        {/* mouth */}
        {mood === 'cheer' || mood === 'wave' ? (
          <path d="M88 128 Q100 144 112 128 Z" fill={t.ink} />
        ) : mood === 'sleepy' ? (
          <circle cx="100" cy="134" r="4" fill={t.ink} />
        ) : (
          <path d="M90 130 Q100 140 110 130" stroke={t.ink} strokeWidth="4" fill="none" strokeLinecap="round" />
        )}

        {/* hug heart */}
        {mood === 'hug' && (
          <motion.path
            d="M100 168 C92 160 84 156 84 149 C84 144 88 141 92 141 C96 141 98 143 100 146 C102 143 104 141 108 141 C112 141 116 144 116 149 C116 156 108 160 100 168 Z"
            fill="#F43F5E"
            initial={{ scale: 0 }}
            animate={{ scale: [1, 1.15, 1] }}
            transition={{ repeat: Infinity, duration: 1.4 }}
            style={{ transformOrigin: '100px 155px' }}
          />
        )}
      </svg>
    </motion.div>
  );
}
