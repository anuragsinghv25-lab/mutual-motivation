import type { CSSProperties } from 'react';

export type Mode = 'neutral' | 'her' | 'him';

export interface ModeTheme {
  key: Mode;
  user: string;
  partner: string;
  /** Name of the progress world this person grows. */
  world: string;
  /** the mascot's name on this side */
  companion: string;
  vars: Record<string, string>;
  aurora: [string, string];
  auroraLight: boolean;
  mascot: { body: [string, string]; cheek: string; ink: string; sprout: string };
  spark: string[];
}

const shared = {
  '--mm-radius': '26px',
};

export const THEMES: Record<Mode, ModeTheme> = {
  neutral: {
    key: 'neutral',
    user: 'friend',
    partner: '',
    world: '',
    companion: 'Momo & Mimi',
    vars: {
      ...shared,
      '--mm-bg': '#FDF7F4',
      '--mm-bg-2': '#F6ECF2',
      '--mm-surface': 'rgba(255,255,255,0.6)',
      '--mm-card': '#FFFFFF',
      '--mm-ink': '#3B2F3A',
      '--mm-soft': '#8E7F8A',
      '--mm-line': 'rgba(59,47,58,0.08)',
      '--mm-primary': '#F59E9E',
      '--mm-primary-ink': '#9A3B4A',
      '--mm-primary-soft': '#FDE2E2',
      '--mm-accent': '#A5B4FC',
      '--mm-accent-soft': '#E0E7FF',
      '--mm-shadow': '0 10px 30px -12px rgba(59,47,58,0.18)',
      '--mm-font': 'var(--font-rounded)',
    },
    aurora: ['#FBCFE8', '#C7D2FE'],
    auroraLight: true,
    mascot: { body: ['#FFE4D6', '#FBC4C4'], cheek: '#F9A8B8', ink: '#3B2F3A', sprout: '#86EFAC' },
    spark: ['#F9A8D4', '#A5B4FC', '#FDE68A'],
  },
  her: {
    key: 'her',
    user: 'Neha',
    partner: 'Anurag',
    world: 'garden',
    companion: 'Mimi',
    vars: {
      ...shared,
      '--mm-bg': '#FFF5F9',
      '--mm-bg-2': '#FCE7F3',
      '--mm-surface': 'rgba(255,255,255,0.66)',
      '--mm-card': '#FFFFFF',
      '--mm-ink': '#4A2236',
      '--mm-soft': '#A07489',
      '--mm-line': 'rgba(236,72,153,0.12)',
      '--mm-primary': '#EC4899',
      '--mm-primary-ink': '#BE185D',
      '--mm-primary-soft': '#FCE7F3',
      '--mm-accent': '#A78BFA',
      '--mm-accent-soft': '#EDE9FE',
      '--mm-shadow': '0 14px 34px -16px rgba(236,72,153,0.35)',
      '--mm-font': 'var(--font-rounded)',
      '--mm-radius': '28px',
    },
    aurora: ['#F9A8D4', '#C4B5FD'],
    auroraLight: true,
    mascot: { body: ['#FFD1E3', '#F9A8D4'], cheek: '#F472B6', ink: '#4A2236', sprout: '#F472B6' },
    spark: ['#EC4899', '#F9A8D4', '#C4B5FD', '#FDE68A'],
  },
  him: {
    key: 'him',
    user: 'Anurag',
    partner: 'Neha',
    world: 'skyline',
    companion: 'Momo',
    vars: {
      ...shared,
      '--mm-bg': '#080D1A',
      '--mm-bg-2': '#0E1730',
      '--mm-surface': 'rgba(17,26,51,0.62)',
      '--mm-card': '#0F1830',
      '--mm-ink': '#E6EDF7',
      '--mm-soft': '#7F93B3',
      '--mm-line': 'rgba(96,165,250,0.14)',
      '--mm-primary': '#3B82F6',
      '--mm-primary-ink': '#93C5FD',
      '--mm-primary-soft': 'rgba(59,130,246,0.16)',
      '--mm-accent': '#22D3EE',
      '--mm-accent-soft': 'rgba(34,211,238,0.14)',
      '--mm-shadow': '0 16px 40px -18px rgba(0,0,0,0.7)',
      '--mm-font': 'var(--font-geo)',
      '--mm-radius': '20px',
    },
    aurora: ['#1D4ED8', '#06B6D4'],
    auroraLight: false,
    mascot: { body: ['#93C5FD', '#3B82F6'], cheek: '#60A5FA', ink: '#0A1326', sprout: '#22D3EE' },
    spark: ['#3B82F6', '#22D3EE', '#93C5FD', '#E0F2FE'],
  },
};

export const partnerColor: Record<Mode, string> = {
  neutral: '#A5B4FC',
  her: '#3B82F6', // Anurag shows up in blue on Neha's side
  him: '#EC4899', // Neha shows up in pink on Anurag's side
};

export function modeStyle(mode: Mode): CSSProperties {
  return THEMES[mode].vars as CSSProperties;
}
