'use client';

import { pushEvent } from './push';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, istDay, timeAgo } from './supabase';
import { sampleTasks, partnerToday, week as sampleWeek, wins as sampleWins, journeyDay } from './data';

export type Side = 'her' | 'him';

export interface DayTask {
  id: string;
  text: string;
  done: boolean;
}

export interface CoupleData {
  live: boolean;
  ready: boolean;
  side: Side;
  /** true while you're sharing with each other (an accepted 24h window, always both ways) */
  canSee: boolean;
  access: {
    sharedUntil: string | null; // when the current 24h share ends
    myRequestPending: boolean; // I offered, waiting for them to accept
    incoming: { id: string } | null; // they offered, waiting for me
  };
  myTasks: DayTask[];
  partnerTasks: DayTask[];
  myFocusToday: number;
  partnerFocusToday: number;
  week: { labels: string[]; mine: number[]; theirs: number[] };
  partnerCheckin: { energy: number; line: string | null } | null;
  partnerStudying: { since: number } | null;
  seenByPartnerAt: string | null;
  cheersToday: number;
  wins: Win[];
  journeyDay: number;
  journeyTotal: number;
  actions: {
    addTask: (text: string) => Promise<void>;
    toggleTask: (id: string, done: boolean) => Promise<void>;
    removeTask: (id: string) => Promise<void>;
    saveCheckin: (c: { energy: number; line: string; isPrivate: boolean }) => Promise<void>;
    /** Returns an error message, or null when the request was sent. */
    requestAccess: () => Promise<string | null>;
    cancelRequest: () => Promise<void>;
    respondAccess: (id: string, allow: boolean) => Promise<void>;
    revokeAccess: () => Promise<void>;
    logFocus: (minutes: number, planned: number, withPartner: boolean) => Promise<void>;
    setStudying: (v: boolean) => void;
    /** Server copy of a running timer, so the phone is notified when it ends. */
    startFocusTimer: (endsAt: number, planned: number, withPartner: boolean) => Promise<void>;
    /** Stopped early: forget the timer and log what was done. */
    endFocusEarly: (minutesDone: number, planned: number, withPartner: boolean) => Promise<void>;
    /** Ran out while the app was open: log it once (the server may already have). */
    finishFocus: (planned: number, withPartner: boolean) => Promise<void>;
    cheer: () => Promise<void>;
    cheerWin: (win: Win) => Promise<void>;
    markSeen: () => Promise<void>;
  };
}

/** A finished task, a finished goal step, or a 25+ minute focus session. */
export interface Win {
  id: string;
  kind: 'task' | 'goal' | 'focus';
  who: 'you' | 'partner';
  text: string;
  ago: string;
  /** I cheered this (their win) */
  cheered: boolean;
  /** they cheered this (my win) */
  cheeredByThem: boolean;
}

const Ctx = createContext<CoupleData | null>(null);

export function useCouple(): CoupleData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCouple must be used inside <CoupleProvider>');
  return v;
}

function last7Labels() {
  const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return Array.from({ length: 7 }, (_, k) => {
    const d = new Date(`${istDay(k - 6)}T12:00:00`);
    return names[d.getDay()];
  });
}

/* ───────────────────────── demo (no Supabase) ───────────────────────── */

function useDemo(side: Side): CoupleData {
  const other: Side = side === 'her' ? 'him' : 'her';
  const key = `mm-tasks-${side}`;
  const [myTasks, setMyTasks] = useState<DayTask[]>(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved) as DayTask[];
    } catch {}
    return sampleTasks[side];
  });
  const [focus, setFocus] = useState(side === 'her' ? 50 : 85);
  const [now] = useState(() => Date.now());
  const [sharedUntil, setSharedUntil] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [incoming, setIncoming] = useState<{ id: string } | null>(null);

  // Demo: the other person offers to share a few seconds in.
  useEffect(() => {
    const id = setTimeout(() => setIncoming({ id: 'demo' }), 7000);
    return () => clearTimeout(id);
  }, []);
  const in24h = () => new Date(Date.now() + 86_400_000).toISOString();

  const persist = (next: DayTask[]) => {
    setMyTasks(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  };

  const p = partnerToday[side];
  return {
    live: false,
    ready: true,
    side,
    canSee: sharedUntil !== null,
    access: { sharedUntil, myRequestPending: pending, incoming },
    myTasks,
    partnerTasks: sampleTasks[other],
    myFocusToday: focus,
    partnerFocusToday: p.focusMin,
    week: { labels: sampleWeek.labels, mine: sampleWeek[side], theirs: sampleWeek[other] },
    partnerCheckin: { energy: p.energy, line: p.note },
    partnerStudying: p.studyingNow ? { since: now - p.studyingFor * 60000 } : null,
    seenByPartnerAt: new Date(now - 40 * 60000).toISOString(),
    cheersToday: 2,
    wins: sampleWins.map((w, i) => ({ id: `demo-win-${i}`, kind: 'task' as const, who: w.who as 'you' | 'partner', text: w.text, ago: w.ago, cheered: false, cheeredByThem: w.who === 'you' })),
    journeyDay: journeyDay[side],
    journeyTotal: journeyDay.total,
    actions: {
      addTask: async (text) => persist([...myTasks, { id: `t${Date.now()}`, text, done: false }]),
      toggleTask: async (id, done) => persist(myTasks.map((t) => (t.id === id ? { ...t, done } : t))),
      removeTask: async (id) => persist(myTasks.filter((t) => t.id !== id)),
      saveCheckin: async () => {},
      requestAccess: async () => {
        if (incoming) {
          setIncoming(null);
          setSharedUntil(in24h());
          return null;
        }
        setPending(true);
        // Demo: they accept after a moment.
        setTimeout(() => {
          setPending(false);
          setSharedUntil(in24h());
        }, 2500);
        return null;
      },
      cancelRequest: async () => setPending(false),
      respondAccess: async (_id, allow) => {
        setIncoming(null);
        if (allow) setSharedUntil(in24h());
      },
      revokeAccess: async () => setSharedUntil(null),
      logFocus: async (m) => setFocus((f) => f + m),
      setStudying: () => {},
      startFocusTimer: async () => {},
      endFocusEarly: async (m) => {
        if (m >= 1) setFocus((f) => f + m);
      },
      finishFocus: async (m) => setFocus((f) => f + m),
      cheer: async () => {},
      cheerWin: async () => {},
      markSeen: async () => {},
    },
  };
}

/* ───────────────────────── live (Supabase) ───────────────────────── */

interface Snapshot {
  partnerId: string | null;
  access: CoupleData['access'];
  createdAt: string | null;
  myTasks: DayTask[];
  partnerTasks: DayTask[];
  focus: { user_id: string; day: string; minutes: number }[];
  partnerCheckin: { energy: number; line: string | null } | null;
  seenAt: string | null;
  cheersToday: number;
  wins: { id: string; kind: Win['kind']; user_id: string; text: string; at: string }[];
  cheerRefs: { from_user: string; ref_id: string }[];
}

const emptySnap: Snapshot = {
  partnerId: null,
  access: { sharedUntil: null, myRequestPending: false, incoming: null },
  createdAt: null,
  myTasks: [],
  partnerTasks: [],
  focus: [],
  partnerCheckin: null,
  seenAt: null,
  cheersToday: 0,
  wins: [],
  cheerRefs: [],
};

function useLive(side: Side, userId: string): CoupleData {
  const sb = supabase!;
  const [snap, setSnap] = useState<Snapshot>(emptySnap);
  const [ready, setReady] = useState(false);
  const [studying, setStudyingState] = useState<{ since: number } | null>(null);
  const presence = useRef<RealtimeChannel | null>(null);
  const partnerIdRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    const today = istDay();
    const weekStart = istDay(-6);
    const [profiles, requests, tasks, focus, wins, goalWins, focusWins, cheerRefs] = await Promise.all([
      sb.from('profiles').select('id, side, created_at'),
      sb.from('access_requests').select('id, requester, owner, status, expires_at').in('status', ['pending', 'approved']).order('created_at', { ascending: false }).limit(20),
      sb.from('tasks').select('id, user_id, text, done').eq('day', today).order('created_at'),
      sb.from('focus_sessions').select('user_id, day, minutes').gte('day', weekStart),
      sb.from('tasks').select('id, user_id, text, done_at').eq('done', true).not('done_at', 'is', null).order('done_at', { ascending: false }).limit(8),
      sb.from('goal_tasks').select('id, user_id, text, done_at').eq('status', 'done').not('done_at', 'is', null).order('done_at', { ascending: false }).limit(8),
      sb.from('focus_sessions').select('id, user_id, minutes, created_at').gte('minutes', 25).order('created_at', { ascending: false }).limit(8),
      sb.from('cheers').select('from_user, ref_id').not('ref_id', 'is', null).order('created_at', { ascending: false }).limit(200),
    ]);
    const me = profiles.data?.find((p) => p.id === userId);
    const partner = profiles.data?.find((p) => p.id !== userId) ?? null;
    partnerIdRef.current = partner?.id ?? null;

    let partnerCheckin: Snapshot['partnerCheckin'] = null;
    let seenAt: string | null = null;
    let cheersToday = 0;
    if (partner) {
      const [ci, seen, cheers] = await Promise.all([
        sb.from('checkins').select('energy, line, day').eq('user_id', partner.id).gte('day', istDay(-1)).order('day', { ascending: false }).limit(1),
        sb.from('seen').select('seen_at').eq('viewer', partner.id).eq('owner', userId).eq('section', 'day').maybeSingle(),
        sb.from('cheers').select('id', { count: 'exact', head: true }).eq('to_user', userId).gte('created_at', `${today}T00:00:00+05:30`),
      ]);
      partnerCheckin = ci.data?.[0] ? { energy: ci.data[0].energy, line: ci.data[0].line } : null;
      seenAt = seen.data?.seen_at ?? null;
      cheersToday = cheers.count ?? 0;
    }

    const nowMs = Date.now();
    const reqs = requests.data ?? [];
    const live = (r: (typeof reqs)[number]) => r.status === 'approved' && r.expires_at && Date.parse(r.expires_at) > nowMs;
    const access: CoupleData['access'] = {
      sharedUntil: reqs.find(live)?.expires_at ?? null,
      myRequestPending: reqs.some((r) => r.requester === userId && r.status === 'pending'),
      incoming: (() => {
        const r = reqs.find((x) => x.owner === userId && x.status === 'pending');
        return r ? { id: r.id } : null;
      })(),
    };

    const rows = tasks.data ?? [];
    setSnap({
      partnerId: partner?.id ?? null,
      access,
      createdAt: me?.created_at ?? null,
      myTasks: rows.filter((t) => t.user_id === userId).map(({ id, text, done }) => ({ id, text, done })),
      partnerTasks: rows.filter((t) => t.user_id !== userId).map(({ id, text, done }) => ({ id, text, done })),
      focus: focus.data ?? [],
      partnerCheckin,
      seenAt,
      cheersToday,
      wins: [
        ...(wins.data ?? []).map((w) => ({ id: w.id, kind: 'task' as const, user_id: w.user_id, text: w.text, at: w.done_at as string })),
        ...(goalWins.data ?? []).map((w) => ({ id: w.id, kind: 'goal' as const, user_id: w.user_id, text: w.text, at: w.done_at as string })),
        ...(focusWins.data ?? []).map((w) => ({ id: w.id, kind: 'focus' as const, user_id: w.user_id, text: `${w.minutes} min focus session`, at: w.created_at as string })),
      ]
        .sort((a, b) => (a.at < b.at ? 1 : -1))
        .slice(0, 8),
      cheerRefs: (cheerRefs.data ?? []) as Snapshot['cheerRefs'],
    });
    setReady(true);
  }, [sb, userId]);

  // first load + realtime refresh
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 250);
    };
    refresh();
    const db = sb
      .channel('db-changes')
      .on('postgres_changes', { event: '*', schema: 'public' }, refresh)
      .subscribe();

    const pres = sb.channel('couple', { config: { presence: { key: userId } } });
    pres
      .on('presence', { event: 'sync' }, () => {
        const state = pres.presenceState<{ studying: boolean; since: number }>();
        const pid = partnerIdRef.current;
        const entry = pid ? state[pid]?.[0] : undefined;
        setStudyingState(entry?.studying ? { since: entry.since } : null);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void pres.track({ studying: false, since: 0 });
      });
    presence.current = pres;

    // refresh when the app comes back to the foreground
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    const every = setInterval(refresh, 60_000); // closes expired 24h windows on time
    return () => {
      clearTimeout(timer);
      clearInterval(every);
      document.removeEventListener('visibilitychange', onVis);
      void sb.removeChannel(db);
      void sb.removeChannel(pres);
    };
  }, [sb, userId, load]);

  const actions = useMemo<CoupleData['actions']>(
    () => ({
      addTask: async (text) => {
        await sb.from('tasks').insert({ text, day: istDay() });
        await load();
      },
      toggleTask: async (id, done) => {
        setSnap((s) => ({ ...s, myTasks: s.myTasks.map((t) => (t.id === id ? { ...t, done } : t)) }));
        await sb.from('tasks').update({ done, done_at: done ? new Date().toISOString() : null }).eq('id', id);
      },
      removeTask: async (id) => {
        await sb.from('tasks').delete().eq('id', id);
        await load();
      },
      saveCheckin: async ({ energy, line, isPrivate }) => {
        await sb.from('checkins').upsert(
          { user_id: userId, day: istDay(), energy, line: line || null, is_private: isPrivate },
          { onConflict: 'user_id,day' },
        );
      },
      requestAccess: async () => {
        const { error } = await sb.rpc('request_access');
        if (error) return /companion/i.test(error.message) ? 'Choose a companion first to share progress.' : 'Couldn’t send that — please try again.';
        pushEvent('share');
        await load();
        return null;
      },
      cancelRequest: async () => {
        await sb.rpc('cancel_request');
        await load();
      },
      respondAccess: async (id, allow) => {
        await sb.rpc('respond_access', { request_id: id, allow });
        if (allow) pushEvent('share');
        await load();
      },
      revokeAccess: async () => {
        await sb.rpc('revoke_access');
        await load();
      },
      logFocus: async (minutes, planned, withPartner) => {
        await sb.from('focus_sessions').insert({ minutes, planned_minutes: planned, with_partner: withPartner, day: istDay() });
      },
      setStudying: (v) => {
        void presence.current?.track({ studying: v, since: v ? Date.now() : 0 });
      },
      startFocusTimer: async (endsAt, planned, withPartner) => {
        await sb.from('focus_timers').upsert({ user_id: userId, ends_at: new Date(endsAt).toISOString(), planned, with_partner: withPartner });
      },
      endFocusEarly: async (minutesDone, planned, withPartner) => {
        await sb.from('focus_timers').delete().eq('user_id', userId);
        if (minutesDone >= 1) {
          await sb.from('focus_sessions').insert({ minutes: minutesDone, planned_minutes: planned, with_partner: withPartner, day: istDay() });
        }
      },
      finishFocus: async (planned, withPartner) => {
        // Whoever deletes the timer row logs the session — the app or the server, never both.
        const { data, error } = await sb.from('focus_timers').delete().eq('user_id', userId).select('user_id');
        if (error || data?.length) {
          await sb.from('focus_sessions').insert({ minutes: planned, planned_minutes: planned, with_partner: withPartner, day: istDay() });
        }
      },
      cheer: async () => {
        const to = partnerIdRef.current;
        if (to) await sb.from('cheers').insert({ to_user: to });
      },
      cheerWin: async (win) => {
        const to = partnerIdRef.current;
        if (!to || win.who !== 'partner') return;
        if (win.cheered) {
          await sb.from('cheers').delete().eq('from_user', userId).eq('ref_id', win.id);
        } else {
          const { data } = await sb.from('cheers').insert({ to_user: to, kind: 'heart', ref_id: win.id, ref_kind: win.kind, ref_text: win.text.slice(0, 200) }).select('id').single();
          if (data) pushEvent('cheer', data.id);
        }
        await load();
      },
      markSeen: async () => {
        const owner = partnerIdRef.current;
        if (owner) await sb.from('seen').upsert({ viewer: userId, owner, section: 'day', seen_at: new Date().toISOString() });
      },
    }),
    [sb, userId, load],
  );

  const today = istDay();
  const days = Array.from({ length: 7 }, (_, k) => istDay(k - 6));
  const sum = (uid: (id: string) => boolean, day: string) =>
    snap.focus.filter((f) => uid(f.user_id) && f.day === day).reduce((a, f) => a + f.minutes, 0);
  const isMe = (id: string) => id === userId;
  const isPartner = (id: string) => id !== userId;

  const dayNo = snap.createdAt
    ? Math.min(66, Math.floor((Date.parse(`${today}T00:00:00+05:30`) - Date.parse(snap.createdAt)) / 86_400_000) + 1)
    : 1;

  return {
    live: true,
    ready,
    side,
    canSee: snap.access.sharedUntil !== null,
    access: snap.access,
    myTasks: snap.myTasks,
    partnerTasks: snap.partnerTasks,
    myFocusToday: sum(isMe, today),
    partnerFocusToday: sum(isPartner, today),
    week: { labels: last7Labels(), mine: days.map((d) => sum(isMe, d)), theirs: days.map((d) => sum(isPartner, d)) },
    partnerCheckin: snap.access.sharedUntil ? snap.partnerCheckin : null,
    partnerStudying: snap.access.sharedUntil ? studying : null,
    seenByPartnerAt: snap.seenAt && snap.seenAt.slice(0, 10) >= istDay(-1) ? snap.seenAt : null,
    cheersToday: snap.cheersToday,
    wins: snap.wins.map((w) => ({
      id: w.id,
      kind: w.kind,
      who: w.user_id === userId ? 'you' : 'partner',
      text: w.text,
      ago: timeAgo(w.at),
      cheered: snap.cheerRefs.some((c) => c.ref_id === w.id && c.from_user === userId),
      cheeredByThem: snap.cheerRefs.some((c) => c.ref_id === w.id && c.from_user !== userId),
    })),
    journeyDay: Math.max(1, dayNo),
    journeyTotal: 66,
    actions,
  };
}

/* ───────────────────────── provider ───────────────────────── */

function DemoProvider({ side, children }: { side: Side; children: ReactNode }) {
  const data = useDemo(side);
  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

function LiveProvider({ side, userId, children }: { side: Side; userId: string; children: ReactNode }) {
  const data = useLive(side, userId);
  return <Ctx.Provider value={data}>{children}</Ctx.Provider>;
}

export function CoupleProvider({ side, userId, children }: { side: Side; userId: string | null; children: ReactNode }) {
  return userId && supabase ? (
    <LiveProvider side={side} userId={userId}>
      {children}
    </LiveProvider>
  ) : (
    <DemoProvider key={side} side={side}>
      {children}
    </DemoProvider>
  );
}
