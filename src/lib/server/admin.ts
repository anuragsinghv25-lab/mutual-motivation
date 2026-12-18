import 'server-only';
import { createHash, randomInt } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export type Side = 'her' | 'him';

/** Accepts a pasted URL with extra bits (trailing slash, /rest/v1, spaces) and keeps only the origin. */
export function cleanUrl(v?: string) {
  if (!v) return undefined;
  try {
    return new URL(v.trim()).origin;
  } catch {
    return undefined;
  }
}

/** Service-role client: server only, never sent to the browser. */
export function admin() {
  const url = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function parseSide(v: unknown): Side | null {
  return v === 'her' || v === 'him' ? v : null;
}

export const isPin = (v: unknown): v is string => typeof v === 'string' && /^\d{6}$/.test(v);

// Unambiguous characters (no 0/O, 1/I/L)
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** e.g. K7QM-2XPA-9HDR — 12 random characters, ~59 bits. */
export function newRecoveryCode() {
  const chars = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}

export function hashCode(code: string) {
  const normal = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return createHash('sha256').update(`tiny-steps:${normal}`).digest('hex');
}

export function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** Same hash the database uses for owner-issued reset codes (see issue_reset in the SQL). */
export function hashResetCode(code: string) {
  const normal = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return createHash('sha256').update(`tiny-steps-reset:${normal}`).digest('hex');
}

type Admin = NonNullable<ReturnType<typeof admin>>;
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;

/** Lock-out is per username (or per IP-less key) and per kind of code. */
export async function isLocked(sb: Admin, key: string, kind: string) {
  const { data } = await sb.from('pin_throttle').select('failures, window_start').eq('key', key).eq('kind', kind).maybeSingle();
  if (!data) return false;
  const fresh = Date.now() - Date.parse(data.window_start) < WINDOW_MS;
  return fresh && data.failures >= MAX_FAILURES;
}

export async function recordFailure(sb: Admin, key: string, kind: string) {
  const { data } = await sb.from('pin_throttle').select('failures, window_start').eq('key', key).eq('kind', kind).maybeSingle();
  const fresh = data && Date.now() - Date.parse(data.window_start) < WINDOW_MS;
  await sb.from('pin_throttle').upsert({
    key,
    kind,
    failures: fresh ? data.failures + 1 : 1,
    window_start: fresh ? data.window_start : new Date().toISOString(),
  });
  await new Promise((r) => setTimeout(r, 800)); // slow down guessing
}

export async function clearFailures(sb: Admin, key: string, kind: string) {
  await sb.from('pin_throttle').delete().eq('key', key).eq('kind', kind);
}

export async function logEvent(sb: Admin, userId: string, kind: 'pin_set' | 'pin_recovered' | 'pin_owner_reset') {
  await sb.from('security_events').insert({ user_id: userId, kind });
}

export const LOCKED_MESSAGE = 'Too many tries. Please wait 15 minutes and try again.';

/** "@Anurag " → "anurag" */
export const cleanUsername = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/^@/, '').toLowerCase() : '');
export const isUsername = (v: string) => /^[a-z0-9._]{3,20}$/.test(v);

/** Finds an account by @username, with the email its password login uses. */
export async function findAccount(sb: Admin, username: string) {
  const { data: p } = await sb.from('profiles').select('id, side, display_name, pin_set').ilike('username', username).maybeSingle();
  if (!p) return null;
  const { data } = await sb.auth.admin.getUserById(p.id);
  return data.user ? { ...p, email: data.user.email ?? '' } : null;
}

/** Signs in with email + PIN on the server and hands the session to the browser. */
export async function passwordSession(email: string, pin: string) {
  const url = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password: pin });
  if (error || !data.session) return null;
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
}
