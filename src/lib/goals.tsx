'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase, istDay } from './supabase';

// ───────────────────────── types ─────────────────────────

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  why: string | null;
  deadline: string | null;
  hours_per_week: number | null;
  status: 'active' | 'paused' | 'done' | 'archived';
  shared: boolean;
  version: number;
  summary: string | null;
  motivation: string | null;
  created_at: string;
  goal_type?: string;
  analysis?: GapAnalysis | null;
}
export interface GapAnalysis {
  headline: string;
  strengths: string[];
  gaps: { area: string; now: string; needed: string; how: string }[];
  first_focus: string;
}
export interface Phase {
  id: string;
  goal_id: string;
  version: number;
  idx: number;
  title: string;
  why: string | null;
  start_date: string;
  end_date: string;
  status: 'upcoming' | 'active' | 'done' | 'dropped';
}
export interface Week {
  id: string;
  goal_id: string;
  version: number;
  week_no: number;
  start_date: string;
  focus: string;
  planned: boolean;
  phase_id: string | null;
}
export interface GTask {
  id: string;
  goal_id: string;
  version: number;
  day: string;
  text: string;
  minutes: number | null;
  status: 'todo' | 'done' | 'skipped' | 'dropped';
  track?: string | null;
}
export interface Change {
  id: string;
  goal_id: string;
  from_version: number;
  to_version: number;
  reason: string;
  summary: string | null;
  created_at: string;
}

export interface GoalView extends Goal {
  phases: Phase[]; // current version
  weeks: Week[]; // current version
  tasks: GTask[]; // all versions, excluding dropped
  changes: Change[];
  currentPhase: Phase | null;
  currentWeek: Week | null;
  progress: number; // 0–100, tasks done / tasks planned so far
  doneCount: number;
}

export interface CoachQuestion {
  question: string;
  options: string[];
  multi: boolean;
}
export interface PlanDraft {
  summary: string;
  motivation: string;
  phases: { title: string; why: string; weeks: number }[];
  weeks: { week: number; phase: number; focus: string }[];
  tasks: { week: number; day: number; title: string; minutes: number; track?: string }[];
}
export interface ReplanDraft extends PlanDraft {
  message: string;
  keep: string[];
  drop: string[];
  add: string[];
  new_deadline: string;
}

// ───────────────────────── coach API (server routes) ─────────────────────────

export async function coach<T>(path: string, body: object): Promise<T & { error?: string; sample?: boolean; warning?: string }> {
  type R = T & { error?: string; sample?: boolean; warning?: string };
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  let res: Response;
  try {
    res = await fetch(`/api/coach/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    return { error: navigator.onLine ? 'Couldn’t reach the app server. Try again?' : 'You’re offline. Check your internet and try again.' } as R;
  }
  try {
    return (await res.json()) as R;
  } catch {
    // Not JSON → the server itself gave up (usually a time limit), not your internet.
    if (res.status === 504 || res.status === 408) return { error: 'Momo took too long thinking. Tap again — it’s usually quicker the second time.' } as R;
    return { error: `Something went wrong on the server (${res.status}). Try again?` } as R;
  }
}

// ───────────────────────── building the view ─────────────────────────

function buildView(g: Goal, phases: Phase[], weeks: Week[], tasks: GTask[], changes: Change[], today: string): GoalView {
  const ph = phases.filter((p) => p.goal_id === g.id && p.version === g.version).sort((a, b) => a.idx - b.idx);
  const wk = weeks.filter((w) => w.goal_id === g.id && w.version === g.version).sort((a, b) => a.week_no - b.week_no);
  const tk = tasks.filter((t) => t.goal_id === g.id && t.status !== 'dropped').sort((a, b) => a.day.localeCompare(b.day));
  const due = tk.filter((t) => t.day <= today || t.status === 'done');
  const doneCount = tk.filter((t) => t.status === 'done').length;
  return {
    ...g,
    phases: ph,
    weeks: wk,
    tasks: tk,
    changes: changes.filter((c) => c.goal_id === g.id).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    currentPhase: ph.find((p) => p.start_date <= today && p.end_date >= today) ?? (ph.length && today > ph[ph.length - 1].end_date ? ph[ph.length - 1] : ph[0] ?? null),
    currentWeek: [...wk].reverse().find((w) => w.start_date <= today) ?? wk[0] ?? null,
    progress: due.length ? Math.round((doneCount / due.length) * 100) : 0,
    doneCount,
  };
}

// ───────────────────────── demo data (no Supabase) ─────────────────────────

function demoGoals(userId: string, side: 'her' | 'him'): { goals: Goal[]; phases: Phase[]; weeks: Week[]; tasks: GTask[] } {
  const today = istDay();
  const start = istDay(-17);
  const add = (d: string, n: number) => {
    const x = new Date(`${d}T12:00:00Z`);
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  };
  const title = side === 'her' ? 'Crack my semester exams with a 9+ CGPA' : 'Switch to a Product Analyst role by June';
  const g: Goal = {
    id: `demo-goal-${side}`,
    user_id: userId,
    title,
    why: side === 'her' ? 'I want to prove to myself I can do it' : 'I want work that uses my BA + tech mix',
    deadline: add(start, 12 * 7),
    hours_per_week: 8,
    status: 'active',
    shared: true,
    version: 1,
    summary: 'A 12-week path in four phases: fix the basics, build depth, practise, then prove it.',
    motivation: side === 'her' ? 'You said you want to prove it to yourself. Every small session is proof.' : 'You said you want work that uses your BA + tech mix. Each step gets you closer.',
    created_at: start,
  };
  const names = side === 'her' ? ['Fix the basics', 'Go deeper', 'Practise papers', 'Final revision'] : ['Fill SQL & metrics gaps', 'Build 2 case studies', 'Polish CV & portfolio', 'Apply & interview'];
  const phases: Phase[] = names.map((t, idx) => ({
    id: `${side}-p${idx}`,
    goal_id: g.id,
    version: 1,
    idx,
    title: t,
    why: idx === 0 ? 'Small wins first, so the habit sticks.' : 'Builds on the last phase.',
    start_date: add(start, idx * 21),
    end_date: add(start, idx * 21 + 20),
    status: idx === 0 ? 'active' : 'upcoming',
  }));
  const weeks: Week[] = Array.from({ length: 12 }, (_, i) => ({
    id: `${side}-w${i}`,
    goal_id: g.id,
    version: 1,
    week_no: i + 1,
    start_date: add(start, i * 7),
    focus: `${names[Math.floor(i / 3)]} — part ${(i % 3) + 1}`,
    planned: i < 3,
    phase_id: `${side}-p${Math.floor(i / 3)}`,
  }));
  const texts = side === 'her'
    ? ['Revise unit 3 notes', 'Solve 15 practice MCQs', 'Make a one-page summary', 'Teach one concept out loud']
    : ['30 min SQL window functions', 'Write 1 metric definition', 'Read 1 product teardown', 'Draft case study outline'];
  const tasks: GTask[] = [];
  for (let d = 0; d < 21; d++) {
    if (d % 7 === 2 || d % 7 === 6) continue;
    const day = add(start, d);
    tasks.push({ id: `${side}-t${d}`, goal_id: g.id, version: 1, day, text: texts[d % texts.length], minutes: 30, status: day < today ? (d % 5 === 0 ? 'skipped' : 'done') : 'todo' });
  }
  return { goals: [g], phases, weeks, tasks };
}

function demoBoth(meId: string, side: 'her' | 'him') {
  const a = demoGoals(meId, side);
  const b = demoGoals('demo-partner', side === 'her' ? 'him' : 'her');
  return { goals: [...a.goals, ...b.goals], phases: [...a.phases, ...b.phases], weeks: [...a.weeks, ...b.weeks], tasks: [...a.tasks, ...b.tasks], changes: [] as Change[] };
}

function addDaysLocal(d: string, n: number) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

/** Demo mode only: turn a plan into rows in memory (the server does this for real). */
function materialiseLocal(goal: Goal, plan: PlanDraft, startDay: string) {
  let cursor = 0;
  const phases: Phase[] = plan.phases.map((ph, idx) => {
    const p: Phase = {
      id: `${goal.id}-v${goal.version}-p${idx}`,
      goal_id: goal.id,
      version: goal.version,
      idx,
      title: ph.title,
      why: ph.why,
      start_date: addDaysLocal(startDay, cursor * 7),
      end_date: addDaysLocal(startDay, (cursor + ph.weeks) * 7 - 1),
      status: idx === 0 ? 'active' : 'upcoming',
    };
    cursor += ph.weeks;
    return p;
  });
  const weeks: Week[] = plan.weeks.map((w) => ({
    id: `${goal.id}-v${goal.version}-w${w.week}`,
    goal_id: goal.id,
    version: goal.version,
    week_no: w.week,
    start_date: addDaysLocal(startDay, (w.week - 1) * 7),
    focus: w.focus,
    planned: w.week <= 2,
    phase_id: phases[w.phase]?.id ?? null,
  }));
  const tasks: GTask[] = plan.tasks.map((t, i) => ({
    id: `${goal.id}-v${goal.version}-t${i}`,
    goal_id: goal.id,
    version: goal.version,
    day: addDaysLocal(startDay, (t.week - 1) * 7 + (t.day - 1)),
    text: t.title,
    minutes: t.minutes,
    status: 'todo',
  }));
  return { phases, weeks, tasks };
}

// ───────────────────────── context ─────────────────────────

interface GoalsData {
  ready: boolean;
  mine: GoalView[];
  partner: GoalView[]; // partner's shared goals (only during a share window)
  todayTasks: (GTask & { goalTitle: string; carried: boolean })[];
  refresh: () => Promise<void>;
  toggleTask: (id: string, done: boolean) => Promise<void>;
  setShared: (goalId: string, shared: boolean) => Promise<void>;
  setStatus: (goalId: string, status: Goal['status']) => Promise<void>;
  weekNote: string | null;
  live: boolean;
  /** demo mode only: keep a new or re-planned goal in memory */
  applyLocal: (p: { goalId?: string; title?: string; plan: PlanDraft; deadline: string; hours: number; reason?: string; message?: string }) => string;
}

const Ctx = createContext<GoalsData | null>(null);
export function useGoals() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useGoals must be inside <GoalsProvider>');
  return v;
}

export function GoalsProvider({ userId, side, children }: { userId: string | null; side: 'her' | 'him'; children: ReactNode }) {
  const live = Boolean(userId && supabase);
  const meId = userId ?? `demo-${side}`;
  const [raw, setRaw] = useState<{ goals: Goal[]; phases: Phase[]; weeks: Week[]; tasks: GTask[]; changes: Change[] }>(() =>
    live ? { goals: [], phases: [], weeks: [], tasks: [], changes: [] } : demoBoth(meId, side),
  );
  const [ready, setReady] = useState(!live);
  const [weekNote, setWeekNote] = useState<string | null>(null);
  const planning = useRef(new Set<string>());

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    const sb = supabase;
    const { data: goals } = await sb.from('goals').select('*').neq('status', 'archived').order('created_at');
    const ids = (goals ?? []).map((g) => g.id);
    if (!ids.length) {
      setRaw({ goals: [], phases: [], weeks: [], tasks: [], changes: [] });
      setReady(true);
      return;
    }
    const [phases, weeks, tasks, changes] = await Promise.all([
      sb.from('goal_phases').select('*').in('goal_id', ids),
      sb.from('goal_weeks').select('*').in('goal_id', ids),
      sb.from('goal_tasks').select('*').in('goal_id', ids).neq('status', 'dropped'),
      sb.from('goal_changes').select('*').in('goal_id', ids),
    ]);
    setRaw({
      goals: (goals ?? []) as Goal[],
      phases: (phases.data ?? []) as Phase[],
      weeks: (weeks.data ?? []) as Week[],
      tasks: (tasks.data ?? []) as GTask[],
      changes: (changes.data ?? []) as Change[],
    });
    setReady(true);
  }, [userId]);

  useEffect(() => {
    if (!live || !supabase) return;
    const sb = supabase;
    let t: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(t);
      t = setTimeout(() => void load(), 300);
    };
    refresh();
    const ch = sb
      .channel('goals-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goals' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goal_tasks' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'access_requests' }, refresh)
      .subscribe();
    return () => {
      clearTimeout(t);
      void sb.removeChannel(ch);
    };
  }, [live, load]);

  const today = istDay();
  const views = useMemo(
    () => raw.goals.map((g) => buildView(g, raw.phases, raw.weeks, raw.tasks, raw.changes, today)),
    [raw, today],
  );
  const mine = views.filter((g) => g.user_id === meId);
  const partner = views.filter((g) => g.user_id !== meId);

  // A new week started with no tasks yet → ask Momo to plan it (once per session).
  useEffect(() => {
    if (!live) return;
    for (const g of mine) {
      const w = g.currentWeek;
      if (g.status !== 'active' || !w || w.planned || planning.current.has(w.id)) continue;
      planning.current.add(w.id);
      void coach<{ note?: string; planned?: number }>('week', { goalId: g.id }).then((r) => {
        if (r.note && r.planned) setWeekNote(r.note);
        void load();
      });
    }
  }, [live, mine, load]);

  const yesterday = istDay(-1);
  const todayTasks = mine
    .filter((g) => g.status === 'active')
    .flatMap((g) =>
      g.tasks
        .filter((t) => t.day === today || (t.day === yesterday && t.status === 'todo'))
        .map((t) => ({ ...t, goalTitle: g.title, carried: t.day !== today })),
    )
    .slice(0, 6);

  const toggleTask = async (id: string, done: boolean) => {
    setRaw((r) => ({ ...r, tasks: r.tasks.map((t) => (t.id === id ? { ...t, status: done ? 'done' : 'todo' } : t)) }));
    if (supabase && live) await supabase.from('goal_tasks').update({ status: done ? 'done' : 'todo', done_at: done ? new Date().toISOString() : null }).eq('id', id);
  };
  const setShared = async (goalId: string, shared: boolean) => {
    setRaw((r) => ({ ...r, goals: r.goals.map((g) => (g.id === goalId ? { ...g, shared } : g)) }));
    if (supabase && live) await supabase.from('goals').update({ shared }).eq('id', goalId);
  };
  const setStatus = async (goalId: string, status: Goal['status']) => {
    setRaw((r) => ({ ...r, goals: r.goals.map((g) => (g.id === goalId ? { ...g, status } : g)) }));
    if (supabase && live) await supabase.from('goals').update({ status, updated_at: new Date().toISOString() }).eq('id', goalId);
  };

  const applyLocal: GoalsData['applyLocal'] = ({ goalId, title, plan, deadline, hours, reason, message }) => {
    const start = istDay();
    const id = goalId ?? `local-${Date.now()}`;
    setRaw((r) => {
      const old = r.goals.find((g) => g.id === id);
      const goal: Goal = old
        ? { ...old, version: old.version + 1, deadline, summary: plan.summary, motivation: plan.motivation }
        : { id, user_id: meId, title: title ?? 'My goal', why: null, deadline, hours_per_week: hours, status: 'active', shared: false, version: 1, summary: plan.summary, motivation: plan.motivation, created_at: new Date().toISOString() };
      const rows = materialiseLocal(goal, plan, start);
      return {
        goals: old ? r.goals.map((g) => (g.id === id ? goal : g)) : [...r.goals, goal],
        phases: [...r.phases, ...rows.phases],
        weeks: [...r.weeks, ...rows.weeks],
        tasks: [...r.tasks.map((t) => (t.goal_id === id && t.status === 'todo' && t.day >= start ? { ...t, status: 'dropped' as const } : t)), ...rows.tasks],
        changes: old
          ? [...r.changes, { id: `c${Date.now()}`, goal_id: id, from_version: old.version, to_version: goal.version, reason: reason ?? 'Plan updated', summary: message ?? null, created_at: new Date().toISOString() }]
          : r.changes,
      };
    });
    return id;
  };

  const value: GoalsData = { ready, mine, partner, todayTasks, refresh: load, toggleTask, setShared, setStatus, weekNote, live, applyLocal };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
