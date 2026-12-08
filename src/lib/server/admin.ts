import 'server-only';
import { createHash, randomInt } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export type Side = 'her' | 'him';

export const EMAIL: Record<Side, string> = {
  her: process.env.NEXT_PUBLIC_HER_EMAIL || 'neha@example.com',
  him: process.env.NEXT_PUBLIC_HIS_EMAIL || 'anurag@example.com',
};

/** Service-role client: server only, never sent to the browser. */
export function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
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
