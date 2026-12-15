// Motivation nudges, sent by Vercel Cron (see vercel.json):
//   ?slot=evening  ~8 pm India time — only if you haven't shown up today;
//                  plus a short weekly recap on Sundays.
//   ?slot=late     ~10 pm — a last, gentle "2-minute day" if today is still empty.
// A day counts when a task or goal step is done, 10+ focus minutes, or a check-in.
// Nothing private is read: no feelings, no notes, no answers.
import { connection } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { admin } from '@/lib/server/admin';
import { istToday, addDays } from '@/lib/server/coach';
import { notify } from '@/lib/server/push';

const pick = <T,>(list: T[], seed: string) => list[[...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % list.length];
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);

async function activity(sb: SupabaseClient, userId: string, from: string) {
  const [t, g, f, c] = await Promise.all([
    sb.from('tasks').select('day').eq('user_id', userId).eq('done', true).gte('day', from),
    sb.from('goal_tasks').select('day').eq('user_id', userId).eq('status', 'done').gte('day', from),
    sb.from('focus_sessions').select('day, minutes').eq('user_id', userId).gte('day', from),
    sb.from('checkins').select('day').eq('user_id', userId).gte('day', from),
  ]);
  const focus = new Map<string, number>();
  const sessions = new Map<string, number>();
  for (const r of f.data ?? []) {
    focus.set(r.day, (focus.get(r.day) ?? 0) + r.minutes);
    sessions.set(r.day, (sessions.get(r.day) ?? 0) + 1);
  }
  const days = new Set<string>([...(t.data ?? []).map((r) => r.day), ...(g.data ?? []).map((r) => r.day), ...(c.data ?? []).map((r) => r.day)]);
  focus.forEach((m, d) => m >= 10 && days.add(d));
  const count = (a: string, b: string) => [...days].filter((d) => d >= a && d <= b).length;
  const sum = (map: Map<string, number>, a: string, b: string) => [...map].filter(([d]) => d >= a && d <= b).reduce((x, [, v]) => x + v, 0);
  return { days, count, focus, sessions, sum };
}

export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) return Response.json({ ok: false }, { status: 401 });
  const sb = admin();
  if (!sb) return Response.json({ ok: false, reason: 'not configured' });
  const slot = new URL(request.url).searchParams.get('slot') === 'late' ? 'late' : 'evening';

  const today = istToday();
  const yesterday = addDays(today, -1);
  const isSunday = new Date(`${today}T12:00:00Z`).getUTCDay() === 0;
  const { data: people } = await sb.from('profiles').select('id, side, display_name, created_at');
  const { data: settings } = await sb.from('notify_settings').select('user_id, daily');
  const out: Record<string, unknown> = { slot };

  for (const p of people ?? []) {
    const wants = settings?.find((s) => s.user_id === p.id)?.daily ?? true;
    if (!wants) {
      out[p.side] = 'turned off';
      continue;
    }
    const buddy = p.side === 'her' ? 'Mimi' : 'Momo';
    const a = await activity(sb, p.id, addDays(today, -14));
    const startedOn = new Date(p.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const isNew = startedOn >= yesterday;
    const activeToday = a.days.has(today);
    const seed = `${today}${p.side}${slot}`;
    const { data: goal } = await sb.from('goals').select('title').eq('user_id', p.id).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle();
    const results: unknown[] = [];

    // Sunday: short weekly recap for everyone (even on great weeks)
    if (slot === 'evening' && isSunday) {
      const mon = addDays(today, -6);
      const prevMon = addDays(today, -13);
      const minutes = a.sum(a.focus, mon, today);
      const before = a.sum(a.focus, prevMon, addDays(mon, -1));
      const sessions = a.sum(a.sessions, mon, today);
      const shown = a.count(mon, today);
      const diff = minutes - before;
      results.push(
        await notify(sb, {
          from: null,
          to: p.id,
          kind: 'weekly',
          ref: today,
          setting: 'daily',
          message: {
            title: `📊 Your week: ${shown}/7 days`,
            body: `${sessions} focus sessions · ${fmtMin(minutes)}${before || minutes ? (diff >= 0 ? ` (↑${fmtMin(diff)})` : ` (↓${fmtMin(-diff)})`) : ''}. Tap for the full picture.`,
            url: '/?tab=progress',
          },
        }),
      );
    }

    if (activeToday) {
      out[p.side] = results.length ? results : 'already showed up';
      continue;
    }

    let title: string;
    let body: string;
    if (slot === 'late') {
      title = pick(['🌙 Last call for today', '🌙 Still time for one tiny step', '🌙 Before you sleep…'], seed);
      body = pick(
        [
          'A 2-minute day still counts. Open one note, read one page — done.',
          'Not a big session. Just 5 minutes, so tomorrow-you says thanks.',
          `Even 2 minutes keeps today alive. ${buddy} will cheer.`,
        ],
        seed,
      );
    } else {
      const missedYesterday = !a.days.has(yesterday) && !isNew;
      const last7 = a.count(addDays(today, -6), yesterday);
      const prev7 = a.count(addDays(today, -13), addDays(today, -7));
      if (missedYesterday) {
        title = pick(['💪 Never miss twice', '🔁 Today is the comeback day', '🌱 One miss is nothing'], seed);
        body = pick(
          [
            'Missing one day doesn’t break a habit. Missing two starts to. One small step tonight?',
            'People who reach their goals aren’t perfect — they come back. Come back tonight.',
            `Yesterday was quiet. ${goal ? `${goal.title}: ` : ''}just one tiny step today keeps you on track.`,
          ],
          seed,
        );
      } else if (prev7 > 0 && last7 < prev7) {
        title = pick(['🌤️ A slower week — that’s okay', '🌤️ Let’s steady the rhythm'], seed);
        body = `You showed up ${last7} of the last 7 days (${prev7} the week before). A 15-minute focus tonight turns it around.`;
      } else {
        title = pick(['🎯 Someone like you shows up', '⏱️ Time for a little focus?', `🦊 ${buddy} is waiting`], seed);
        body = pick(
          [
            `You’re the kind of person who keeps going. 20 minutes on ${goal ? `“${goal.title}”` : 'your goal'} — phone down, timer on.`,
            'Nothing logged today yet. One focus session and today counts.',
            'Small steps, every day. Start a 15-minute focus and see how it feels.',
          ],
          seed,
        );
      }
      if (p.side === 'her') title = title.replace('🦊', '🐰');
    }

    results.push(
      await notify(sb, { from: null, to: p.id, kind: slot === 'late' ? 'late' : 'daily', ref: today, setting: 'daily', message: { title, body, url: '/?tab=focus' } }),
    );
    out[p.side] = results;
  }
  return Response.json({ ok: true, out });
}
