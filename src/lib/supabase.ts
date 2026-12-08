import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanUrl(v?: string) {
  if (!v) return undefined;
  try {
    return new URL(v.trim()).origin; // tolerate a pasted trailing slash or /rest/v1
  } catch {
    return undefined;
  }
}

const url = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

/** null when the env vars aren't set → the app runs in demo mode on sample data. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

export const isLive = supabase !== null;

/** The two agreed logins. No real email is used anywhere. */
export const LOGIN_EMAIL = {
  her: process.env.NEXT_PUBLIC_HER_EMAIL || 'neha@example.com',
  him: process.env.NEXT_PUBLIC_HIS_EMAIL || 'anurag@example.com',
} as const;

/** Today's date in India, as YYYY-MM-DD. */
export function istDay(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d}d ago`;
}
