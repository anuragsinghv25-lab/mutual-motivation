// One gentle evening reminder (opt-in), only for someone who hasn't done anything today.
// Vercel Cron calls this once a day at ~8 pm India time — see vercel.json.
import { connection } from 'next/server';
import { admin } from '@/lib/server/admin';
import { istToday } from '@/lib/server/coach';
import { notify } from '@/lib/server/push';

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) return Response.json({ ok: false }, { status: 401 });
  const sb = admin();
  if (!sb) return Response.json({ ok: false, reason: 'not configured' });

  const today = istToday();
  const { data: wanted } = await sb.from('notify_settings').select('user_id').eq('daily', true);
  const { data: people } = await sb.from('profiles').select('id, side');
  const out: Record<string, string | number> = {};
  for (const w of wanted ?? []) {
    const p = people?.find((x) => x.id === w.user_id);
    if (!p) continue;
    const [t, g, f, c] = await Promise.all([
      sb.from('tasks').select('id', { count: 'exact', head: true }).eq('user_id', p.id).eq('day', today).eq('done', true),
      sb.from('goal_tasks').select('id', { count: 'exact', head: true }).eq('user_id', p.id).eq('day', today).eq('status', 'done'),
      sb.from('focus_sessions').select('id', { count: 'exact', head: true }).eq('user_id', p.id).eq('day', today),
      sb.from('checkins').select('user_id', { count: 'exact', head: true }).eq('user_id', p.id).eq('day', today),
    ]);
    const did = (t.count ?? 0) + (g.count ?? 0) + (f.count ?? 0) + (c.count ?? 0);
    if (did > 0) {
      out[p.side] = 'already active';
      continue;
    }
    const buddy = p.side === 'her' ? 'Mimi' : 'Momo';
    const r = await notify(sb, {
      from: null,
      to: p.id,
      kind: 'daily',
      ref: today,
      setting: 'daily',
      message: { title: '🌱 One tiny step?', body: `Even 2 minutes counts today. ${buddy} is here.` },
    });
    out[p.side] = r.skipped ?? r.sent;
  }
  return Response.json({ ok: true, out });
}
