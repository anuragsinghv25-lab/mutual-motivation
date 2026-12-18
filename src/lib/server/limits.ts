import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

// Beta: up to 30 people. AI is generous per person, with a safety ceiling for the whole app.
export const MAX_USERS = Number(process.env.MAX_USERS ?? 30);
export const AI_PER_PERSON_PER_DAY = Number(process.env.AI_PER_PERSON_PER_DAY ?? 120);
export const AI_WHOLE_APP_PER_DAY = Number(process.env.AI_WHOLE_APP_PER_DAY ?? 2500);

/** Counts one AI call. Returns a friendly message when today's allowance is used up. */
export async function aiQuota(sb: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await sb.rpc('bump_ai_usage', { p_user: userId });
  if (error) return null; // table not there yet → don't block anyone
  if (Number(data) > AI_PER_PERSON_PER_DAY) return 'You’ve used today’s AI help — it refills at midnight 🌙';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const { data: rows } = await sb.from('ai_usage').select('calls').eq('day', today);
  const total = (rows ?? []).reduce((a, r) => a + (r.calls as number), 0);
  if (total > AI_WHOLE_APP_PER_DAY) return 'The AI is resting for today — it’s back tomorrow 🌙';
  return null;
}

/** Is there room for one more person? */
export async function hasRoom(sb: SupabaseClient) {
  const { count } = await sb.from('profiles').select('id', { count: 'exact', head: true }).not('username', 'is', null);
  return (count ?? 0) < MAX_USERS;
}
