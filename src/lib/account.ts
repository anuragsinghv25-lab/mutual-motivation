'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { pushEvent } from './push';
import { THEMES } from './theme';

export type Side = 'her' | 'him';

export interface Me {
  id: string;
  display_name: string;
  username: string | null;
  side: Side | null;
  onboarded: boolean;
  email: string | null;
  find_by_email: boolean;
}
export interface Companion {
  id: string;
  display_name: string;
  username: string | null;
  side: Side | null;
  since: string;
}
export interface Incoming {
  id: string;
  from_id: string;
  name: string;
  username: string | null;
  side: Side | null;
  created_at: string;
  expires_at: string;
}
export interface Outgoing {
  id: string;
  kind: 'direct' | 'link';
  target: string;
  state: 'waiting' | 'expired' | 'accepted';
  created_at: string;
  expires_at: string;
}

/* ───────────────────────── server auth routes ───────────────────────── */

export interface AuthResult {
  error?: string;
  recoveryCode?: string;
  side?: Side;
  session?: { access_token: string; refresh_token: string } | null;
}

export async function authApi(path: string, body: object): Promise<AuthResult> {
  try {
    const res = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return (await res.json()) as AuthResult;
  } catch {
    return { error: 'No connection. Try again?' };
  }
}

/** Puts a session from our server into the browser client. */
export async function applySession(session: AuthResult['session']) {
  if (!supabase || !session) return 'Signed in, but couldn’t open the app. Try signing in again.';
  const { error } = await supabase.auth.setSession(session);
  return error ? 'Couldn’t open your account. Try again?' : null;
}

export const cleanUsername = (v: string) => v.trim().replace(/^@/, '').toLowerCase();
export const usernameOk = (v: string) => /^[a-z0-9._]{3,20}$/.test(v);

export async function usernameAvailable(v: string) {
  if (!supabase || !usernameOk(v)) return false;
  const { data } = await supabase.rpc('username_available', { p: v });
  return Boolean(data);
}

/** A friendly suggestion from a name: "Rahul Kumar" → "rahul.kumar" */
export function suggestUsername(name: string) {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9 ]/g, '')
    .trim()
    .replace(/\s+/g, '.')
    .slice(0, 16);
  return base.length >= 3 ? base : `${base}friend`.slice(0, 16);
}

export async function loadMe(userId: string): Promise<Me | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('profiles').select('id, display_name, username, side, onboarded, email, find_by_email').eq('id', userId).maybeSingle();
  return (data as Me) ?? null;
}

/* ───────────────────────── invite links ───────────────────────── */

const INVITE_KEY = 'mm-invite';
export function rememberInvite(token: string) {
  try {
    localStorage.setItem(INVITE_KEY, token);
  } catch {}
}
export function pendingInvite() {
  try {
    return localStorage.getItem(INVITE_KEY);
  } catch {
    return null;
  }
}
export function forgetInvite() {
  try {
    localStorage.removeItem(INVITE_KEY);
  } catch {}
}
export async function previewInvite(token: string) {
  if (!supabase) return null;
  const { data } = await supabase.rpc('invite_preview', { p_token: token });
  const row = (data as { name: string; username: string | null; side: Side | null }[] | null)?.[0];
  return row ?? null;
}
export async function acceptInvite(token: string) {
  if (!supabase) return 'Not connected';
  const { error } = await supabase.rpc('accept_invite', { p_token: token });
  if (error) return error.message;
  pushEvent('companion_accepted');
  return null;
}

export const inviteUrl = (token: string) => `${location.origin}/join/${token}`;
export const whatsappInvite = (name: string, url: string) =>
  `https://wa.me/?text=${encodeURIComponent(`Hey! Be my companion on tiny steps 🤝 — we keep each other going with goals, focus and little daily wins.\n\nJoin here (from ${name}): ${url}`)}`;

/* ───────────────────────── companions ───────────────────────── */

export function useCompanions(userId: string | null) {
  const [companion, setCompanion] = useState<Companion | null>(null);
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    const [pairs, inc, out] = await Promise.all([
      supabase.from('companionships').select('id, user_a, user_b, started_at').eq('status', 'active').maybeSingle(),
      supabase.rpc('incoming_companion_requests'),
      supabase.rpc('my_outgoing_request'),
    ]);
    let c: Companion | null = null;
    if (pairs.data) {
      const otherId = pairs.data.user_a === userId ? pairs.data.user_b : pairs.data.user_a;
      const { data: p } = await supabase.from('profiles').select('id, display_name, username, side').eq('id', otherId).maybeSingle();
      if (p) c = { ...(p as Omit<Companion, 'since'>), since: pairs.data.started_at };
    }
    setCompanion(c);
    setIncoming((inc.data ?? []) as Incoming[]);
    setOutgoing(((out.data ?? []) as Outgoing[])[0] ?? null);
    setReady(true);
  }, [userId]);

  useEffect(() => {
    if (!supabase || !userId) return;
    const sb = supabase;
    const first = setTimeout(() => void load(), 0);
    const every = setInterval(() => void load(), 60_000);
    const onFocus = () => document.visibilityState === 'visible' && void load();
    document.addEventListener('visibilitychange', onFocus);
    const ch = sb
      .channel('companion-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'companionships' }, () => void load())
      .subscribe();
    return () => {
      clearTimeout(first);
      clearInterval(every);
      document.removeEventListener('visibilitychange', onFocus);
      void sb.removeChannel(ch);
    };
  }, [userId, load]);

  const call = async (fn: string, args?: object) => {
    if (!supabase) return { error: 'Not connected', data: null };
    const { data, error } = await supabase.rpc(fn, args);
    await load();
    return { error: error?.message ?? null, data };
  };

  return {
    ready,
    companion,
    incoming,
    outgoing,
    reload: load,
    send: async (target: string) => {
      const r = await call('send_companion_request', { p_target: target });
      if (!r.error && r.data) pushEvent('companion_request', r.data as string);
      return r.error;
    },
    createLink: async () => {
      const r = await call('create_invite_link');
      return r.error ? { error: r.error, token: null } : { error: null, token: r.data as string };
    },
    cancel: async () => (await call('cancel_companion_request')).error,
    respond: async (id: string, accept: boolean) => {
      const r = await call('respond_companion_request', { p_id: id, p_accept: accept });
      if (!r.error && accept) pushEvent('companion_accepted');
      return r.error;
    },
    block: async (id: string) => (await call('block_user', { p_user: id })).error,
    end: async () => {
      const r = await call('end_companionship');
      if (!r.error) pushEvent('companion_ended');
      return r.error;
    },
  };
}

/* ───────────────────────── names on screen ───────────────────────── */

/** Puts the real names into the theme labels ("Neha", "Anurag" were fixed before). */
export function applyNames(myName: string, partnerName: string | null) {
  for (const k of ['her', 'him'] as const) {
    THEMES[k].user = myName;
    THEMES[k].partner = partnerName ?? 'your companion';
  }
}
