'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, istDay } from './supabase';

export interface WhyPlan {
  if: string;
  then: string;
}
export interface WhyAnswer {
  q: string;
  a: string;
}
export interface Why {
  goal_id: string;
  user_id: string;
  answers: WhyAnswer[];
  why: string;
  poster_line: string | null;
  for_whom: string | null;
  value: string | null;
  identity: string | null;
  vision: string | null;
  importance: number | null;
  plans: WhyPlan[];
  shared: boolean;
  checked_at: string | null;
  updated_at: string;
}
export type WhyDraft = Pick<Why, 'why' | 'poster_line' | 'for_whom' | 'value' | 'identity' | 'vision' | 'plans'>;

export async function post<T>(path: string, body: object): Promise<T & { error?: string }> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    try {
      return JSON.parse(text) as T & { error?: string };
    } catch {
      return { error: res.status >= 500 ? 'The server took too long. Try again?' : 'Something went wrong' } as T & { error?: string };
    }
  } catch {
    return { error: 'No connection — check your internet' } as T & { error?: string };
  }
}

const DEMO: Why = {
  goal_id: '',
  user_id: 'me',
  answers: [],
  why: 'I want to stand on my own feet, so the people I love never have to worry about me.',
  poster_line: 'So Maa never has to worry about me again.',
  for_whom: 'Maa and Papa',
  value: 'freedom',
  identity: 'I’m someone who shows up, even on slow days.',
  vision: 'Calling home to say “I got it” — and hearing them smile.',
  importance: 8,
  plans: [
    { if: 'I come home tired', then: 'I do 10 minutes of the next step, then rest' },
    { if: 'I open Instagram to “just check”', then: 'I put the phone face down and start a 15-minute focus' },
  ],
  shared: false,
  checked_at: istDay(),
  updated_at: new Date().toISOString(),
};

export function useWhys(userId: string | null, demoGoalId?: string) {
  const live = Boolean(userId && supabase);
  const [whys, setWhys] = useState<Why[]>(() => (!live && demoGoalId ? [{ ...DEMO, goal_id: demoGoalId }] : []));
  const [ready, setReady] = useState(!live);

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    const { data } = await supabase.from('goal_whys').select('*').order('updated_at', { ascending: false });
    setWhys((data ?? []) as Why[]);
    setReady(true);
  }, [userId]);

  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [live, load]);

  const save = async (goalId: string, draft: WhyDraft & { answers: WhyAnswer[]; importance: number | null }) => {
    const row = { goal_id: goalId, ...draft, checked_at: istDay(), updated_at: new Date().toISOString() };
    setWhys((w) => [{ ...DEMO, ...row, user_id: userId ?? 'me', shared: w.find((x) => x.goal_id === goalId)?.shared ?? false } as Why, ...w.filter((x) => x.goal_id !== goalId)]);
    if (!supabase || !userId) return null;
    const { error } = await supabase.from('goal_whys').upsert(row, { onConflict: 'goal_id' });
    await load();
    return error ? 'Couldn’t save — has 0008_release8_why.sql been run?' : null;
  };
  const update = async (goalId: string, patch: Partial<Why>) => {
    setWhys((w) => w.map((x) => (x.goal_id === goalId ? { ...x, ...patch } : x)));
    if (supabase && userId) await supabase.from('goal_whys').update({ ...patch, updated_at: new Date().toISOString() }).eq('goal_id', goalId);
  };

  const mine = whys.filter((w) => w.user_id === (live ? userId : 'me'));
  const byGoal = (goalId: string) => whys.find((w) => w.goal_id === goalId) ?? null;
  return { live, ready, mine, byGoal, save, update, reload: load };
}

/* ───────────────────────── poster → lock-screen wallpaper ───────────────────────── */

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function makeWallpaper(opts: { side: 'her' | 'him'; line: string; forWhom?: string | null; identity?: string | null; goal: string }) {
  const W = 1179;
  const H = 2556;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  await document.fonts?.ready;
  const her = opts.side === 'her';

  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (her) {
    bg.addColorStop(0, '#FFE4EF');
    bg.addColorStop(0.55, '#FFC2DA');
    bg.addColorStop(1, '#F472B6');
  } else {
    bg.addColorStop(0, '#0B1224');
    bg.addColorStop(0.6, '#13224A');
    bg.addColorStop(1, '#1E3A8A');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // soft glow
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.62, 50, W * 0.5, H * 0.62, W * 0.8);
  glow.addColorStop(0, her ? 'rgba(255,255,255,0.55)' : 'rgba(96,165,250,0.28)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const ink = her ? '#5B1238' : '#F1F5FF';
  const soft = her ? 'rgba(91,18,56,0.7)' : 'rgba(226,232,255,0.72)';
  const pad = 110;

  // top 38% stays clear for the lock-screen clock
  let y = H * 0.4;
  ctx.fillStyle = soft;
  ctx.font = '800 40px "Nunito", system-ui, sans-serif';
  ctx.fillText('MY WHY', pad, y);
  y += 40;

  ctx.fillStyle = ink;
  ctx.font = '900 96px "Nunito", system-ui, sans-serif';
  for (const l of wrap(ctx, `“${opts.line}”`, W - pad * 2).slice(0, 6)) {
    y += 112;
    ctx.fillText(l, pad, y);
  }
  y += 70;
  ctx.font = '700 46px "Nunito", system-ui, sans-serif';
  ctx.fillStyle = soft;
  if (opts.forWhom) {
    for (const l of wrap(ctx, `For ${opts.forWhom.replace(/^for\s+/i, '')}`, W - pad * 2).slice(0, 2)) {
      ctx.fillText(l, pad, y);
      y += 60;
    }
  }
  if (opts.identity) {
    y += 10;
    ctx.font = '600 italic 42px "Nunito", system-ui, sans-serif';
    for (const l of wrap(ctx, opts.identity, W - pad * 2).slice(0, 2)) {
      ctx.fillText(l, pad, y);
      y += 56;
    }
  }

  const img = await loadImage(her ? '/mascots/her/heart.webp' : '/mascots/him/cheer.webp');
  if (img) {
    const size = 430;
    ctx.drawImage(img, W - size - 70, H - size - 330, size, (size * img.height) / img.width);
  }
  ctx.fillStyle = soft;
  ctx.font = '700 36px "Nunito", system-ui, sans-serif';
  for (const [k, l] of wrap(ctx, opts.goal, W - pad * 2 - 420).slice(0, 2).entries()) ctx.fillText(l, pad, H - 420 + k * 46);
  ctx.font = '800 34px "Nunito", system-ui, sans-serif';
  ctx.fillText('tiny steps', pad, H - 250);

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) return 'Couldn’t make the image';
  const file = new File([blob], 'my-why.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My why' });
      return null;
    } catch {
      return null; // closed the share sheet
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'my-why.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return null;
}
