'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, istDay } from './supabase';
import type { Rhythm } from './data';
import { pushEvent } from './push';

async function authed<T>(path: string, body: object = {}): Promise<T & { error?: string }> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    return (await res.json()) as T & { error?: string };
  } catch {
    return { error: 'No connection' } as T & { error?: string };
  }
}

/* ───────────────────────── how you seem lately ───────────────────────── */

export function useRhythm(userId: string | null) {
  const [rhythm, setRhythm] = useState<{ state: Rhythm; reason: string } | null>(null);
  useEffect(() => {
    if (!supabase || !userId) return;
    let alive = true;
    void supabase.rpc('my_rhythm').then(({ data }) => {
      if (alive && data?.state) setRhythm({ state: data.state as Rhythm, reason: data.reason ?? '' });
    });
    return () => {
      alive = false;
    };
  }, [userId]);
  return rhythm;
}

/** Personal note for the current state, cached per day so it costs one AI call a day. */
export function useCompanionNote(userId: string | null, state: Rhythm, reason: string) {
  const key = `mm-note-${userId}-${istDay()}-${state}`;
  const [note, setNote] = useState<string | null>(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!userId || !supabase || note) return;
    let alive = true;
    void authed<{ note: string | null }>('/api/companion/note', { state, reason }).then((r) => {
      if (!alive || !r.note) return;
      setNote(r.note);
      try {
        localStorage.setItem(key, r.note);
      } catch {}
    });
    return () => {
      alive = false;
    };
  }, [userId, state, reason, key, note]);
  return note;
}

/* ───────────────────────── shared question ───────────────────────── */

export interface Question {
  id: string;
  level: number;
  text: string;
  asked_on: string;
}

export function useQuestion(userId: string | null) {
  const live = Boolean(userId && supabase);
  const [question, setQuestion] = useState<Question | null>(
    live ? null : { id: 'demo', level: 1, text: 'What’s one small thing that made you smile this week?', asked_on: istDay() },
  );
  const [mine, setMine] = useState<string | null>(null);
  const [theirs, setTheirs] = useState<string | null>(null);
  const [partnerAnswered, setPartnerAnswered] = useState(false);
  const [levels, setLevels] = useState<{ me: number; partner: number }>({ me: 1, partner: 1 });
  const [ready, setReady] = useState(!live);

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    const r = await authed<{ question: Question }>('/api/questions/current');
    const q = r.question ?? null;
    setQuestion(q);
    const { data: profiles } = await supabase.from('profiles').select('id, question_level');
    setLevels({
      me: profiles?.find((p) => p.id === userId)?.question_level ?? 1,
      partner: profiles?.find((p) => p.id !== userId)?.question_level ?? 1,
    });
    if (q) {
      const [{ data: answers }, { data: answered }] = await Promise.all([
        supabase.from('question_answers').select('user_id, answer').eq('question_id', q.id),
        supabase.rpc('partner_answered', { qid: q.id }),
      ]);
      setMine(answers?.find((a) => a.user_id === userId)?.answer ?? null);
      setTheirs(answers?.find((a) => a.user_id !== userId)?.answer ?? null);
      setPartnerAnswered(Boolean(answered));
    }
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
      .channel('question-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'question_answers' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_questions' }, refresh)
      .subscribe();
    return () => {
      clearTimeout(t);
      void sb.removeChannel(ch);
    };
  }, [live, load]);

  const answer = async (text: string) => {
    setMine(text);
    if (supabase && question && live) {
      const { error } = await supabase.from('question_answers').insert({ question_id: question.id, answer: text });
      if (!error) pushEvent('answer', question.id);
      await load();
    }
  };
  const setMyLevel = async (level: number) => {
    setLevels((l) => ({ ...l, me: level }));
    if (supabase && userId) await supabase.from('profiles').update({ question_level: level }).eq('id', userId);
  };

  return { live, ready, question, mine, theirs, partnerAnswered, levels, answer, setMyLevel };
}

/* ───────────────────────── feelings (private) ───────────────────────── */

export type Feeling = 'anxious' | 'low' | 'overwhelmed' | 'frustrated' | 'drained' | 'lonely' | 'okay';

export async function saveFeeling(feeling: Feeling, note?: string) {
  if (!supabase) return;
  await supabase.from('feelings').insert({ feeling, note: note?.trim() || null });
}

/** Words that mean someone may be in danger. We show real help instead of an AI reply. */
const CRISIS = /\b(suicid\w*|kill (my ?self|me)|end (it all|my life)|want to die|wanna die|don'?t want to (live|be here)|self[- ]?harm|hurt (my ?self)|cut(ting)? myself|no reason to live|better off without me)\b/i;
export const needsSafety = (text: string) => CRISIS.test(text);

/* ───────────────────────── nudges ───────────────────────── */

export interface Nudge {
  id: string;
  kind: 'thinking_of_you' | 'letter_opened';
  ref: string | null;
  created_at: string;
}

export function useNudges(userId: string | null) {
  const [inbox, setInbox] = useState<Nudge[]>([]);
  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    const { data } = await supabase.from('nudges').select('id, kind, ref, created_at').eq('to_user', userId).is('seen_at', null).order('created_at').limit(5);
    setInbox((data ?? []) as Nudge[]);
  }, [userId]);

  useEffect(() => {
    if (!supabase || !userId) return;
    const sb = supabase;
    const first = setTimeout(() => void load(), 0);
    const ch = sb
      .channel('nudge-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'nudges' }, () => void load())
      .subscribe();
    return () => {
      clearTimeout(first);
      void sb.removeChannel(ch);
    };
  }, [userId, load]);

  const dismiss = async (id: string) => {
    setInbox((x) => x.filter((n) => n.id !== id));
    if (supabase) await supabase.from('nudges').update({ seen_at: new Date().toISOString() }).eq('id', id);
  };
  return { inbox, dismiss };
}

const NUDGE_GAP_MS = 10 * 60_000;
export function canNudge() {
  try {
    return Date.now() - Number(localStorage.getItem('mm-last-nudge') || 0) > NUDGE_GAP_MS;
  } catch {
    return true;
  }
}
export async function sendThinkingOfYou(userId: string | null) {
  try {
    localStorage.setItem('mm-last-nudge', String(Date.now()));
  } catch {}
  if (!supabase || !userId) return;
  const { data: partner } = await supabase.from('profiles').select('id').neq('id', userId).maybeSingle();
  if (!partner) return;
  const { data } = await supabase.from('nudges').insert({ to_user: partner.id, kind: 'thinking_of_you' }).select('id').single();
  if (data) pushEvent('nudge', data.id);
}

/* ───────────────────────── "Open when" letters ───────────────────────── */

export interface Sealed {
  id: string;
  occasion: string;
  created_at: string;
}
export interface Letter {
  id: string;
  occasion: string;
  body: string;
  created_at: string;
  opened_at: string | null;
  from_user: string;
}

export function useLetters(userId: string | null) {
  const live = Boolean(userId && supabase);
  const [sealed, setSealed] = useState<Sealed[]>(
    live ? [] : [{ id: 'demo-1', occasion: 'when you doubt yourself', created_at: new Date().toISOString() }],
  );
  const [opened, setOpened] = useState<Letter[]>([]);
  const [written, setWritten] = useState<Letter[]>([]);
  const [partnerId, setPartnerId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    const [s, l, p] = await Promise.all([
      supabase.rpc('sealed_letters'),
      supabase.from('letters').select('id, occasion, body, created_at, opened_at, from_user').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id').neq('id', userId).maybeSingle(),
    ]);
    setSealed((s.data ?? []) as Sealed[]);
    const all = (l.data ?? []) as Letter[];
    setOpened(all.filter((x) => x.from_user !== userId));
    setWritten(all.filter((x) => x.from_user === userId));
    setPartnerId(p.data?.id ?? null);
  }, [userId]);

  useEffect(() => {
    if (!live || !supabase) return;
    const sb = supabase;
    const first = setTimeout(() => void load(), 0);
    const ch = sb
      .channel('letter-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'letters' }, () => void load())
      .subscribe();
    return () => {
      clearTimeout(first);
      void sb.removeChannel(ch);
    };
  }, [live, load]);

  const open = async (id: string): Promise<string> => {
    if (!supabase || !live) {
      setSealed((x) => x.filter((s) => s.id !== id));
      return 'This is a sample letter. In the real app, it’s whatever the other person wrote for exactly this moment. 💛';
    }
    const { data, error } = await supabase.rpc('open_letter', { lid: id });
    if (!error) pushEvent('letter_opened');
    await load();
    return error ? 'Couldn’t open this letter right now.' : (data as string);
  };
  const write = async (occasion: string, body: string) => {
    if (!supabase || !live || !partnerId) return 'Letters work once you’re both logged in.';
    const { data, error } = await supabase.from('letters').insert({ to_user: partnerId, occasion, body }).select('id').single();
    if (data) pushEvent('letter_new', data.id);
    await load();
    return error ? 'Couldn’t save the letter. Try again?' : null;
  };
  const remove = async (id: string) => {
    if (!supabase) return;
    await supabase.from('letters').delete().eq('id', id);
    await load();
  };

  return { live, sealed, opened, written, partnerId, open, write, remove };
}
