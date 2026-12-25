// Finishes focus timers that have run out: logs the session and sends a phone
// notification. Called once a minute by Supabase (pg_cron, see 0012_focus_timer.sql)
// only when a timer is due. Safe to call by anyone: it only acts on timers that
// have really ended, and each timer is finished exactly once (deleted atomically).
import { connection } from 'next/server';
import { admin } from '@/lib/server/admin';
import { notify } from '@/lib/server/push';

export const maxDuration = 30;

const istDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export async function GET() {
  await connection();
  const sb = admin();
  if (!sb) return Response.json({ ok: false }, { status: 503 });

  const now = new Date();
  const { data: due, error } = await sb.from('focus_timers').delete().lte('ends_at', now.toISOString()).select('user_id, ends_at, planned, with_partner');
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  let sent = 0;
  for (const t of due ?? []) {
    const ended = new Date(t.ends_at);
    if (now.getTime() - ended.getTime() > 12 * 3600_000) continue; // very old: drop quietly
    await sb.from('focus_sessions').insert({ user_id: t.user_id, minutes: t.planned, planned_minutes: t.planned, with_partner: t.with_partner, day: istDay(ended) });
    const r = await notify(sb, {
      from: t.user_id,
      to: t.user_id,
      kind: 'focus_done',
      ref: t.ends_at,
      setting: 'daily',
      force: true, // you started this timer yourself
      message: { title: `⏰ ${t.planned} min focus done!`, body: 'Nice work 🎉 Take a short break — you earned it.', url: '/?tab=focus', tag: 'focus_done' },
    });
    sent += r.sent;
  }
  return Response.json({ ok: true, finished: due?.length ?? 0, sent });
}
