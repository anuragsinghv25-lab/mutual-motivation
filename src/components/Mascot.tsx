'use client';

/* eslint-disable @next/next/no-img-element -- small static art, served as-is */
import { motion } from 'motion/react';
import type { Mode } from '@/lib/theme';

export type MascotMood = 'happy' | 'wave' | 'sleepy' | 'hug' | 'cheer' | 'focus' | 'thinking' | 'blush';

interface MascotProps {
  mode: Mode;
  mood?: MascotMood;
  size?: number;
  float?: boolean;
  /** use the bigger illustrated scene (studying, hugging a heart, sleeping…) when this mood has one */
  scene?: boolean;
  className?: string;
}

// Momo the fox (Anurag, "The Explorer") and Mimi the bunny (Neha, "The Dreamer").
// Art lives in /public/mascots — swap the files to restyle them without touching code.
const FACE: Record<'her' | 'him', Record<MascotMood, string>> = {
  her: { happy: 'happy', wave: 'excited', cheer: 'excited', sleepy: 'sleepy', hug: 'blushing', focus: 'thinking', thinking: 'thinking', blush: 'blushing' },
  him: { happy: 'happy', wave: 'excited', cheer: 'excited', sleepy: 'chill', hug: 'happy', focus: 'focused', thinking: 'thinking', blush: 'happy' },
};
const SCENE: Record<'her' | 'him', Partial<Record<MascotMood, string>>> = {
  her: { focus: 'study', hug: 'heart', sleepy: 'sleep', cheer: 'heart' },
  him: { focus: 'laptop', sleepy: 'relax', cheer: 'cheer', hug: 'relax' },
};
const NAME = { her: 'Mimi the bunny', him: 'Momo the fox' };

export default function Mascot({ mode, mood = 'happy', size = 160, float = true, scene = false, className = '' }: MascotProps) {
  const floatStyle = float ? { animation: 'mm-float 3.6s ease-in-out infinite' } : undefined;

  // Before anyone is picked: both of them together.
  if (mode === 'neutral') {
    const w = Math.round(size * 1.45);
    return (
      <motion.div
        className={className}
        style={{ width: w, ...floatStyle }}
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 16 }}
      >
        <img src="/mascots/hero.webp" alt="Momo the fox and Mimi the bunny" width={w} height={Math.round((w * 548) / 820)} className="pointer-events-none select-none drop-shadow-xl" draggable={false} />
      </motion.div>
    );
  }

  const sceneFile = scene ? SCENE[mode][mood] : undefined;
  const file = sceneFile ?? FACE[mode][mood];
  const isScene = Boolean(sceneFile);

  return (
    <motion.div
      className={className}
      style={{ width: size, height: isScene ? Math.round(size * 0.9) : size, ...floatStyle }}
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 15 }}
    >
      <motion.img
        key={file}
        src={`/mascots/${mode}/${file}.webp`}
        alt={`${NAME[mode]}, ${mood}`}
        initial={{ scale: 0.85, opacity: 0, rotate: -4 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
        draggable={false}
        className={`h-full w-full select-none object-cover shadow-[var(--mm-shadow)] ${
          isScene ? 'rounded-[28%]' : 'rounded-full'
        } border-[3px] border-[var(--mm-card)]`}
      />
    </motion.div>
  );
}
