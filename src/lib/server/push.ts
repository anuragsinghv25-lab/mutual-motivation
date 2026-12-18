import 'server-only';
import webpush from 'web-push';
import type { SupabaseClient } from '@supabase/supabase-js';

export type Setting = 'nudges' | 'sharing' | 'questions' | 'letters' | 'daily' | 'games';

export interface PushMessage {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let configured: boolean | null = null;
export function pushReady() {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://damn-motivation.vercel.app', pub.trim(), priv.trim());
    configured = true;
  } catch (e) {
    console.error('VAPID keys invalid', e);
    configured = false;
  }
  return configured;
}

/** Hour of day in India (0–23). */
function istHour() {
  return Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false })) % 24;
}

/**
 * Sends one notification to every device of `to`, if they allow this kind.
 * `ref` makes it idempotent: the same (to, kind, ref) is never sent twice.
 * Returns how many devices got it (0 = skipped, quiet hours, or no devices).
 */
export async function notify(
  sb: SupabaseClient,
  opts: { from: string | null; to: string; kind: string; ref: string; setting: Setting; message: PushMessage; force?: boolean },
): Promise<{ sent: number; skipped?: string }> {
  if (!pushReady()) return { sent: 0, skipped: 'not configured' };

  const { data: s } = await sb.from('notify_settings').select('*').eq('user_id', opts.to).maybeSingle();
  const settings = { nudges: true, sharing: true, questions: true, letters: true, daily: true, games: true, quiet: true, ...(s ?? {}) };
  if (!opts.force) {
    if (!settings[opts.setting]) return { sent: 0, skipped: 'turned off' };
    const h = istHour();
    if (settings.quiet && (h >= 23 || h < 7)) return { sent: 0, skipped: 'quiet hours' };
  }

  // claim (to, kind, ref) first, so double taps / retries never send twice
  const { error: dup } = await sb.from('push_log').insert({ from_user: opts.from, to_user: opts.to, kind: opts.kind, ref: opts.ref });
  if (dup) return { sent: 0, skipped: 'already sent' };

  const { data: subs } = await sb.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', opts.to);
  let sent = 0;
  const payload = JSON.stringify({ ...opts.message, url: opts.message.url ?? '/', tag: opts.message.tag ?? opts.kind });
  await Promise.all(
    (subs ?? []).map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 60 * 60 * 12, urgency: 'normal' });
        sent++;
        await sb.from('push_subscriptions').update({ last_ok_at: new Date().toISOString() }).eq('id', sub.id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // the phone removed the app or turned notifications off → forget this device
        if (code === 404 || code === 410) await sb.from('push_subscriptions').delete().eq('id', sub.id);
        else console.error('push failed', code, (e as Error).message);
      }
    }),
  );
  await sb.from('push_log').update({ sent }).eq('to_user', opts.to).eq('kind', opts.kind).eq('ref', opts.ref);
  return { sent };
}

/** Max notifications one person can trigger per day (stops accidental loops). */
export async function underDailyLimit(sb: SupabaseClient, from: string, limit = 30) {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await sb.from('push_log').select('id', { count: 'exact', head: true }).eq('from_user', from).gte('created_at', since);
  return (count ?? 0) < limit;
}

/** The person's active companion (or null), looked up with the service role. */
export async function companionOf(sb: SupabaseClient, userId: string): Promise<{ id: string; pair: string } | null> {
  const { data } = await sb
    .from('companionships')
    .select('id, user_a, user_b')
    .eq('status', 'active')
    .or(`user_a.eq.${userId},user_b.eq.${userId}`)
    .maybeSingle();
  if (!data) return null;
  return { id: data.user_a === userId ? data.user_b : data.user_a, pair: data.id };
}
