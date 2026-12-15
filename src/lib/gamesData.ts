'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, istDay } from './supabase';
import { pushEvent } from './push';

export interface ScoreRow {
  id: string;
  user_id: string;
  game: 'sprint' | 'puzzle';
  daily: boolean;
  day: string;
  config: string;
  score: number;
  correct: number | null;
  total: number | null;
  ms: number | null;
  solved: boolean;
  created_at: string;
}
export type NewScore = Omit<ScoreRow, 'id' | 'user_id' | 'day' | 'created_at'>;

export function useGames(userId: string | null) {
  const live = Boolean(userId && supabase);
  const today = istDay();
  const [rows, setRows] = useState<ScoreRow[]>([]);
  const [partnerPlayed, setPartnerPlayed] = useState<{ puzzle: boolean; sprint: boolean }>({ puzzle: !live, sprint: !live });
  const [ready, setReady] = useState(!live);

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    const [mine, theirs, pp, ps] = await Promise.all([
      supabase.from('game_scores').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(500),
      supabase.from('game_scores').select('*').neq('user_id', userId).eq('daily', true).eq('day', today),
      supabase.rpc('partner_played_daily', { p_game: 'puzzle', p_day: today }),
      supabase.rpc('partner_played_daily', { p_game: 'sprint', p_day: today }),
    ]);
    setRows([...((mine.data ?? []) as ScoreRow[]), ...((theirs.data ?? []) as ScoreRow[])]);
    setPartnerPlayed({ puzzle: Boolean(pp.data), sprint: Boolean(ps.data) });
    setReady(true);
  }, [userId, today]);

  useEffect(() => {
    if (!live || !supabase) return;
    const sb = supabase;
    const first = setTimeout(() => void load(), 0);
    const ch = sb
      .channel('game-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_scores' }, () => void load())
      .subscribe();
    return () => {
      clearTimeout(first);
      void sb.removeChannel(ch);
    };
  }, [live, load]);

  const save = async (s: NewScore) => {
    const local: ScoreRow = { ...s, id: `local-${Date.now()}`, user_id: userId ?? 'me', day: today, created_at: new Date().toISOString() };
    setRows((r) => [local, ...r]);
    if (!supabase || !userId) return;
    const { data, error } = await supabase.from('game_scores').insert(s).select('id').single();
    if (!error && data && s.daily) pushEvent('game', data.id);
    await load();
  };

  const mine = rows.filter((r) => r.user_id === (userId ?? 'me'));
  const myDaily = (game: 'sprint' | 'puzzle') => mine.find((r) => r.daily && r.game === game && r.day === today) ?? null;
  const theirDaily = (game: 'sprint' | 'puzzle') =>
    live ? (rows.find((r) => r.user_id !== userId && r.daily && r.game === game && r.day === today) ?? null) : demoPartner(game, today);

  /** Best for a sprint config: most correct in blitz, fastest in twenty. */
  const best = (config: string) => {
    const list = mine.filter((r) => r.game === 'sprint' && r.config === config && r.solved);
    if (!list.length) return null;
    return config.endsWith('twenty') ? list.reduce((a, b) => ((b.ms ?? 1e9) < (a.ms ?? 1e9) ? b : a)) : list.reduce((a, b) => (b.score > a.score ? b : a));
  };

  const puzzleStreak = (() => {
    const days = new Set(mine.filter((r) => r.game === 'puzzle' && r.daily && r.solved).map((r) => r.day));
    let n = 0;
    let d = days.has(today) ? today : istDay(-1);
    while (days.has(d)) {
      n++;
      d = new Date(Date.parse(`${d}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    }
    return n;
  })();

  return { live, ready, today, save, myDaily, theirDaily, partnerPlayed, best, puzzleStreak, history: mine };
}

function demoPartner(game: 'sprint' | 'puzzle', day: string): ScoreRow {
  return game === 'puzzle'
    ? { id: 'demo-p', user_id: 'partner', game, daily: true, day, config: '', score: 1, correct: 1, total: null, ms: 154_000, solved: true, created_at: '' }
    : { id: 'demo-s', user_id: 'partner', game, daily: true, day, config: '', score: 21, correct: 21, total: 24, ms: 60_000, solved: true, created_at: '' };
}
