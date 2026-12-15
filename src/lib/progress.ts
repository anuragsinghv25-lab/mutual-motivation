'use client';

import { useEffect, useState } from 'react';
import { supabase, istDay } from './supabase';

/* ───────────────────────── raw data ───────────────────────── */

export interface FocusRow {
  day: string;
  minutes: number;
  planned_minutes: number | null;
  with_partner: boolean;
  created_at: string;
}
export interface Raw {
  focus: FocusRow[];
  tasksDone: string[]; // days
  goalDone: string[]; // days
  checkins: string[]; // days
  startedOn: string | null; // first day in the app
}

const WEEKS = 12;
/** A day counts as "showed up": a task done, a goal step done, 10+ focus minutes, or a check-in. */
export const FOCUS_DAY_MIN = 10;

/* ───────────────────────── date helpers (India time) ───────────────────────── */

const toUTC = (d: string) => Date.parse(`${d}T12:00:00Z`);
export const addDays = (d: string, n: number) => new Date(toUTC(d) + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (d: string) => (new Date(toUTC(d)).getUTCDay() + 6) % 7; // Mon = 0
export const mondayOf = (d: string) => addDays(d, -weekday(d));
const istHour = (iso: string) => Number(new Date(iso).toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false })) % 24;

/* ───────────────────────── the numbers ───────────────────────── */

export interface Progress {
  today: string;
  week: { sessions: number; minutes: number; days: number };
  lastWeekSoFar: { sessions: number; minutes: number; days: number };
  focusByDay: { label: string; mine: number; last: number; isToday: boolean; future: boolean }[];
  trend: { label: string; minutes: number }[]; // last 8 weeks, oldest first
  finished: number;
  stoppedEarly: number;
  together: number;
  bestTime: { label: string; emoji: string; share: number } | null;
  heat: { day: string; level: 0 | 1 | 2 | 3; future: boolean }[][]; // [week][weekday]
  showedUp: number; // all-time days showed up
  consistency: { days: number; of: number; pct: number };
  comebacks: number;
  missedYesterday: boolean;
  activeToday: boolean;
  strength: number; // 0–1
}

const DAY_LABEL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const TIMES = [
  { label: 'Mornings', emoji: '🌅', from: 5, to: 12 },
  { label: 'Afternoons', emoji: '☀️', from: 12, to: 17 },
  { label: 'Evenings', emoji: '🌆', from: 17, to: 21 },
  { label: 'Nights', emoji: '🌙', from: 21, to: 29 },
];

export function compute(raw: Raw, today = istDay()): Progress {
  const focusByDayMap = new Map<string, number>();
  const sessionsByDay = new Map<string, number>();
  for (const f of raw.focus) {
    focusByDayMap.set(f.day, (focusByDayMap.get(f.day) ?? 0) + f.minutes);
    sessionsByDay.set(f.day, (sessionsByDay.get(f.day) ?? 0) + 1);
  }
  const score = new Map<string, number>(); // how much happened each day
  const bump = (d: string, n = 1) => score.set(d, (score.get(d) ?? 0) + n);
  raw.tasksDone.forEach((d) => bump(d));
  raw.goalDone.forEach((d) => bump(d));
  raw.checkins.forEach((d) => bump(d, 0.5));
  focusByDayMap.forEach((m, d) => m >= FOCUS_DAY_MIN && bump(d, Math.min(3, m / 25)));
  const showed = (d: string) => (score.get(d) ?? 0) > 0 && (raw.tasksDone.includes(d) || raw.goalDone.includes(d) || raw.checkins.includes(d) || (focusByDayMap.get(d) ?? 0) >= FOCUS_DAY_MIN);

  const mon = mondayOf(today);
  const lastMon = addDays(mon, -7);
  const todayIdx = weekday(today);
  const sumRange = (from: string, count: number) => {
    let sessions = 0;
    let minutes = 0;
    let days = 0;
    for (let i = 0; i < count; i++) {
      const d = addDays(from, i);
      sessions += sessionsByDay.get(d) ?? 0;
      minutes += focusByDayMap.get(d) ?? 0;
      if (showed(d)) days++;
    }
    return { sessions, minutes, days };
  };

  const focusByDay = DAY_LABEL.map((label, i) => ({
    label,
    mine: focusByDayMap.get(addDays(mon, i)) ?? 0,
    last: focusByDayMap.get(addDays(lastMon, i)) ?? 0,
    isToday: i === todayIdx,
    future: i > todayIdx,
  }));

  const trend = Array.from({ length: 8 }, (_, k) => {
    const start = addDays(mon, -7 * (7 - k));
    const m = sumRange(start, 7).minutes;
    const dt = new Date(toUTC(start));
    return { label: k === 7 ? 'now' : `${dt.getUTCDate()}/${dt.getUTCMonth() + 1}`, minutes: m };
  });

  // finished vs stopped early, together, best time (last 8 weeks)
  const since = addDays(mon, -49);
  let finished = 0;
  let stoppedEarly = 0;
  let together = 0;
  const byTime = TIMES.map(() => 0);
  for (const f of raw.focus) {
    if (f.day < since) continue;
    if (f.planned_minutes && f.minutes < f.planned_minutes) stoppedEarly++;
    else finished++;
    if (f.with_partner) together++;
    let h = istHour(f.created_at);
    if (h < 5) h += 24;
    const idx = TIMES.findIndex((t) => h >= t.from && h < t.to);
    if (idx >= 0) byTime[idx] += f.minutes;
  }
  const totalTime = byTime.reduce((a, b) => a + b, 0);
  const best = totalTime > 0 ? byTime.indexOf(Math.max(...byTime)) : -1;

  // 12-week calendar
  const firstMon = addDays(mon, -7 * (WEEKS - 1));
  const heat = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(firstMon, w * 7 + d);
      const s = showed(day) ? (score.get(day) ?? 0) : 0;
      return { day, level: (s === 0 ? 0 : s < 1.5 ? 1 : s < 3 ? 2 : 3) as 0 | 1 | 2 | 3, future: day > today };
    }),
  );

  // consistency over the last 21 days (or since starting, if newer)
  const start = raw.startedOn && raw.startedOn > addDays(today, -20) ? raw.startedOn : addDays(today, -20);
  let of = 0;
  let days = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    of++;
    if (showed(d)) days++;
  }
  // a finished-yesterday streak never "breaks" today until the day is over
  if (!showed(today) && of > 1) of--;

  // comebacks: showed up the day right after a miss
  let comebacks = 0;
  const first = raw.startedOn ?? firstMon;
  for (let d = addDays(first, 2); d <= today; d = addDays(d, 1)) {
    if (showed(d) && !showed(addDays(d, -1)) && showed(addDays(d, -2))) comebacks++;
  }

  let showedUp = 0;
  const all = new Set([...raw.tasksDone, ...raw.goalDone, ...raw.checkins, ...focusByDayMap.keys()]);
  all.forEach((d) => showed(d) && showedUp++);

  return {
    today,
    week: sumRange(mon, 7),
    lastWeekSoFar: sumRange(lastMon, todayIdx + 1),
    focusByDay,
    trend,
    finished,
    stoppedEarly,
    together,
    bestTime: best >= 0 ? { label: TIMES[best].label, emoji: TIMES[best].emoji, share: Math.round((byTime[best] / totalTime) * 100) } : null,
    heat,
    showedUp,
    consistency: { days, of: Math.max(1, of), pct: Math.round((days / Math.max(1, of)) * 100) },
    comebacks,
    missedYesterday: !showed(addDays(today, -1)) && (raw.startedOn ?? today) < today,
    activeToday: showed(today),
    // automaticity grows fast at first, then levels off (~95% around 66 days of showing up)
    strength: 1 - Math.exp(-(Math.log(20) / 66) * showedUp),
  };
}

/* ───────────────────────── sample data for the demo ───────────────────────── */

function sample(side: 'her' | 'him'): Raw {
  const today = istDay();
  const focus: FocusRow[] = [];
  const tasksDone: string[] = [];
  const goalDone: string[] = [];
  const checkins: string[] = [];
  let seed = side === 'her' ? 7 : 13;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 45; i >= 0; i--) {
    const d = addDays(today, -i);
    const p = 0.45 + (45 - i) / 110; // getting more consistent over time
    if (rnd() > p) continue;
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const planned = [15, 25, 25, 45][Math.floor(rnd() * 4)];
      const minutes = rnd() < 0.2 ? Math.max(5, Math.floor(planned * rnd())) : planned;
      const hour = side === 'her' ? 17 + Math.floor(rnd() * 5) : 7 + Math.floor(rnd() * 4);
      focus.push({ day: d, minutes, planned_minutes: planned, with_partner: rnd() < 0.15, created_at: `${d}T${String(hour - 5).padStart(2, '0')}:30:00Z` });
    }
    if (rnd() < 0.8) tasksDone.push(d);
    if (rnd() < 0.5) goalDone.push(d);
    if (rnd() < 0.6) checkins.push(d);
  }
  return { focus, tasksDone, goalDone, checkins, startedOn: addDays(today, -45) };
}

/* ───────────────────────── hook ───────────────────────── */

export function useProgress(userId: string | null, side: 'her' | 'him') {
  const live = Boolean(userId && supabase);
  const [raw, setRaw] = useState<Raw | null>(() => (live ? null : sample(side)));

  useEffect(() => {
    if (!supabase || !userId) return;
    let alive = true;
    const from = addDays(mondayOf(istDay()), -7 * (WEEKS - 1));
    void Promise.all([
      supabase.from('focus_sessions').select('day, minutes, planned_minutes, with_partner, created_at').eq('user_id', userId).gte('day', from).limit(3000),
      supabase.from('tasks').select('day').eq('user_id', userId).eq('done', true).gte('day', from).limit(3000),
      supabase.from('goal_tasks').select('day').eq('user_id', userId).eq('status', 'done').gte('day', from).limit(3000),
      supabase.from('checkins').select('day').eq('user_id', userId).gte('day', from).limit(1000),
      supabase.from('profiles').select('created_at').eq('id', userId).maybeSingle(),
    ]).then(([f, t, g, c, p]) => {
      if (!alive) return;
      setRaw({
        focus: (f.data ?? []) as FocusRow[],
        tasksDone: (t.data ?? []).map((r) => r.day),
        goalDone: (g.data ?? []).map((r) => r.day),
        checkins: (c.data ?? []).map((r) => r.day),
        startedOn: p.data?.created_at ? new Date(p.data.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : null,
      });
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  return raw ? compute(raw) : null;
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);
